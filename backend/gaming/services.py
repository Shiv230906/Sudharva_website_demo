import hashlib
import hmac
from decimal import Decimal
from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone

from .models import (
    Achievement,
    Certificate,
    Contribution,
    ContributionLedgerEntry,
    Participant,
    ParticipantBadge,
    PaymentWebhookEvent,
    StepProgress,
)


def get_conversion_rate_paise() -> int:
    rate = int(getattr(settings, 'STEP_CONVERSION_RATE_PAISE', 500))
    return max(1, rate)


VALID_AVATAR_IDS = [f"runner_{i:02d}" for i in range(1, 15)]


def resolve_valid_avatar_id(avatar_id: str | None, participant_id: int | str = 1, avatar_seed: str | None = '') -> str:
    """
    Validates participant avatar_id against the 14 valid humanoid models (runner_01..runner_14).
    Excludes animation-only/robot assets (e.g. runner_00 / Running.fbx) via deterministic reassignment.
    """
    if avatar_id:
        clean = str(avatar_id).strip().lower()
        if clean not in ('runner_00', 'runner_0', 'running.fbx') and clean in VALID_AVATAR_IDS:
            return clean
    seed_str = f"{participant_id}:{avatar_seed or ''}"
    digest = int(hashlib.sha256(seed_str.encode('utf-8')).hexdigest(), 16)
    return VALID_AVATAR_IDS[digest % len(VALID_AVATAR_IDS)]


def compute_hmac_signature(raw_body: bytes, secret: str | None = None) -> str:
    key = (secret or getattr(settings, 'PAYMENT_WEBHOOK_SECRET', '')).encode('utf-8')
    return hmac.new(key, raw_body, hashlib.sha256).hexdigest()


def verify_webhook_signature(raw_body: bytes, provided_signature: str) -> bool:
    if not provided_signature:
        return False
    expected = compute_hmac_signature(raw_body)
    return hmac.compare_digest(expected, provided_signature.strip())


def _sync_verified_contributions_to_ledger(participant: Participant) -> None:
    """
    Ensures directly created/seeded VERIFIED SUPPORTER contributions (with no existing
    ledger credit yet) are recorded as immutable ledger entries inside the transaction.
    PENDING / FAILED / CANCELLED / REGISTRATION_FEE contributions are strictly ignored.
    """
    verified_supporter = participant.contributions.filter(
        status='VERIFIED',
        contribution_type='SUPPORTER',
    )
    for c in verified_supporter:
        credit_key = f"credit:{c.transaction_id}"
        if not ContributionLedgerEntry.objects.filter(idempotency_key=credit_key).exists():
            paise = c.amount_paise or int((c.amount * 100).to_integral_value())
            if paise > 0:
                ContributionLedgerEntry.objects.create(
                    participant=participant,
                    contribution=c,
                    entry_type='CREDIT',
                    amount_paise=paise,
                    idempotency_key=credit_key,
                    note=f"Verified supporter contribution ({c.transaction_id})",
                )
        refund_paise = int(((c.refunded_amount or Decimal('0.00')) * 100).to_integral_value())
        if refund_paise > 0:
            has_refund_ledger = ContributionLedgerEntry.objects.filter(
                contribution=c,
                entry_type='REFUND',
            ).exists()
            if not has_refund_ledger:
                ContributionLedgerEntry.objects.create(
                    participant=participant,
                    contribution=c,
                    entry_type='REFUND',
                    amount_paise=-refund_paise,
                    idempotency_key=f"refund-init:{c.transaction_id}",
                    note=f"Initial refund deduction ({c.transaction_id})",
                )


def calculate_participant_steps(participant: Participant, conversion_rate_paise: int | None = None) -> StepProgress:
    """
    Concurrency-safe integer-paise step calculation from the immutable contribution ledger.

    Authoritative formula:
        earned_steps = eligible_net_contributions_paise // conversion_rate_paise
        remaining_paise = eligible_net_contributions_paise - earned_steps * conversion_rate_paise
    """
    rate_paise = max(1, int(conversion_rate_paise or get_conversion_rate_paise()))

    with transaction.atomic():
        locked_participant = Participant.objects.select_for_update().get(pk=participant.pk)
        _sync_verified_contributions_to_ledger(locked_participant)

        agg = ContributionLedgerEntry.objects.filter(participant=locked_participant).aggregate(
            total=Sum('amount_paise')
        )
        eligible_net_paise = max(0, int(agg['total'] or 0))

        earned_steps = eligible_net_paise // rate_paise
        remaining_paise = eligible_net_paise - (earned_steps * rate_paise)
        total_rupees = (Decimal(eligible_net_paise) / Decimal(100)).quantize(Decimal('0.01'))

        target_steps = locked_participant.category.target_steps or 10000
        raw_completion = (Decimal(earned_steps) / Decimal(target_steps)) * Decimal('100.00')
        completion = min(Decimal('100.00'), raw_completion).quantize(Decimal('0.01'))

        progress, _ = StepProgress.objects.get_or_create(participant=locked_participant)
        progress.eligible_net_contributions_paise = eligible_net_paise
        progress.remaining_paise = remaining_paise
        progress.total_eligible_contributions = total_rupees
        progress.steps_earned = earned_steps
        progress.completion_percentage = completion
        progress.save()

        check_and_unlock_milestones(locked_participant, completion)
        return progress


def check_and_unlock_milestones(participant: Participant, completion_percentage: Decimal) -> None:
    achievements = Achievement.objects.all()
    for ach in achievements:
        if completion_percentage >= ach.required_percentage:
            badge, _ = ParticipantBadge.objects.get_or_create(
                participant=participant,
                achievement=ach,
            )
            if not badge.is_unlocked:
                badge.is_unlocked = True
                badge.unlocked_at = timezone.now()
                badge.save()

    if completion_percentage >= Decimal('100.00'):
        cert, _ = Certificate.objects.get_or_create(
            participant=participant,
            defaults={'certificate_code': f"SUD-2027-{participant.bib_number}"},
        )
        if not cert.is_issued:
            cert.is_issued = True
            cert.save()


def recalculate_leaderboard_ranks(category_name: str | None = None) -> None:
    """
    Calculates rankings based on steps_earned descending inside an atomic transaction.
    """
    with transaction.atomic():
        participants = Participant.objects.all()
        if category_name:
            participants = participants.filter(category__name=category_name)

        progress_records = (
            StepProgress.objects.select_for_update()
            .filter(participant__in=participants)
            .order_by('-steps_earned', '-eligible_net_contributions_paise', 'last_updated')
        )

        current_rank = 1
        for p in progress_records:
            old_rank = p.current_rank
            new_change = (old_rank - current_rank) if old_rank > 0 else 0
            if p.current_rank != current_rank or p.rank_change != new_change:
                p.current_rank = current_rank
                p.rank_change = new_change
                p.save(update_fields=['current_rank', 'rank_change'])
            current_rank += 1


def process_payment_webhook_event(
    *,
    event_id: str,
    event_type: str,
    payload: dict,
    signature_valid: bool,
) -> tuple[dict, int]:
    """
    Idempotently processes an authoritative payment gateway webhook notification.
    Enforces:
    - Signature verification
    - Duplicate webhook idempotency via PaymentWebhookEvent.event_id & Ledger idempotency_key
    - Server-side amount, currency, and campaign attribution checks
    - Atomic ledger append + step recalculation + leaderboard rank update
    """
    if not signature_valid:
        return {"error": "Invalid webhook signature"}, 403

    if not event_id or not event_type:
        return {"error": "Missing event_id or event_type"}, 400

    gateway_order_id = str(payload.get('gateway_order_id', ''))
    gateway_payment_id = str(payload.get('gateway_payment_id', ''))

    with transaction.atomic():
        try:
            webhook_event, created = PaymentWebhookEvent.objects.get_or_create(
                event_id=event_id,
                defaults={
                    'event_type': event_type,
                    'gateway_order_id': gateway_order_id,
                    'gateway_payment_id': gateway_payment_id,
                    'signature_valid': signature_valid,
                    'processed': False,
                    'payload': payload,
                },
            )
        except IntegrityError:
            return {"status": "duplicate_ignored", "event_id": event_id}, 200

        if not created and webhook_event.processed:
            return {"status": "duplicate_ignored", "event_id": event_id}, 200

        contribution = (
            Contribution.objects.select_for_update()
            .filter(gateway_order_id=gateway_order_id)
            .first()
        )
        if not contribution:
            return {"error": f"Contribution order not found: {gateway_order_id}"}, 404

        participant = Participant.objects.select_for_update().get(pk=contribution.participant_id)

        currency = str(payload.get('currency', 'INR')).upper()
        campaign_code = str(payload.get('campaign_code', getattr(settings, 'CAMPAIGN_CODE', 'SUDHARVA-2027')))
        if currency != contribution.currency.upper():
            return {"error": f"Currency mismatch: expected {contribution.currency}, got {currency}"}, 400
        if campaign_code != contribution.campaign_code:
            return {"error": f"Campaign mismatch: expected {contribution.campaign_code}, got {campaign_code}"}, 400

        if event_type in ('payment.captured', 'payment.verified'):
            paid_paise = int(payload.get('amount_paise', 0))
            if paid_paise != contribution.amount_paise:
                return {
                    "error": f"Amount mismatch: expected {contribution.amount_paise}, got {paid_paise}"
                }, 400

            contribution.status = 'VERIFIED'
            if gateway_payment_id:
                contribution.gateway_payment_id = gateway_payment_id
            contribution.save(update_fields=['status', 'gateway_payment_id'])

            if contribution.contribution_type == 'SUPPORTER':
                ledger_key = f"credit:{contribution.transaction_id}"
                if not ContributionLedgerEntry.objects.filter(idempotency_key=ledger_key).exists():
                    ContributionLedgerEntry.objects.create(
                        participant=participant,
                        contribution=contribution,
                        entry_type='CREDIT',
                        amount_paise=paid_paise,
                        idempotency_key=ledger_key,
                        gateway_event_id=event_id,
                        note=f"Webhook payment captured ({gateway_payment_id or contribution.transaction_id})",
                    )

        elif event_type in ('payment.failed', 'payment.cancelled'):
            if contribution.status == 'PENDING':
                contribution.status = 'FAILED' if event_type == 'payment.failed' else 'CANCELLED'
                contribution.save(update_fields=['status'])

        elif event_type == 'refund.processed':
            refund_paise = int(payload.get('refund_paise', contribution.amount_paise))
            if refund_paise <= 0:
                return {"error": "Invalid refund_paise"}, 400

            refund_id = str(payload.get('refund_id', event_id))
            ledger_key = f"refund:{contribution.transaction_id}:{refund_id}"
            if not ContributionLedgerEntry.objects.filter(idempotency_key=ledger_key).exists():
                ContributionLedgerEntry.objects.create(
                    participant=participant,
                    contribution=contribution,
                    entry_type='REFUND',
                    amount_paise=-refund_paise,
                    idempotency_key=ledger_key,
                    gateway_event_id=event_id,
                    note=f"Confirmed refund ({refund_id})",
                )
                total_refunded = contribution.refunded_amount + (Decimal(refund_paise) / Decimal(100))
                contribution.refunded_amount = min(contribution.amount, total_refunded).quantize(Decimal('0.01'))
                if contribution.refunded_amount >= contribution.amount:
                    contribution.status = 'REFUNDED'
                contribution.save(update_fields=['refunded_amount', 'status'])

        elif event_type in ('payment.dispute.lost', 'chargeback.confirmed'):
            chargeback_paise = int(payload.get('chargeback_paise', contribution.amount_paise))
            if chargeback_paise <= 0:
                return {"error": "Invalid chargeback_paise"}, 400

            dispute_id = str(payload.get('dispute_id', event_id))
            ledger_key = f"chargeback:{contribution.transaction_id}:{dispute_id}"
            if not ContributionLedgerEntry.objects.filter(idempotency_key=ledger_key).exists():
                ContributionLedgerEntry.objects.create(
                    participant=participant,
                    contribution=contribution,
                    entry_type='CHARGEBACK',
                    amount_paise=-chargeback_paise,
                    idempotency_key=ledger_key,
                    gateway_event_id=event_id,
                    note=f"Confirmed chargeback ({dispute_id})",
                )
                contribution.status = 'CHARGEBACK'
                contribution.save(update_fields=['status'])

        elif event_type == 'adjustment.approved':
            adj_paise = int(payload.get('adjustment_paise', 0))
            adj_id = str(payload.get('adjustment_id', event_id))
            ledger_key = f"adjustment:{adj_id}"
            if adj_paise != 0 and not ContributionLedgerEntry.objects.filter(idempotency_key=ledger_key).exists():
                ContributionLedgerEntry.objects.create(
                    participant=participant,
                    contribution=contribution,
                    entry_type='ADJUSTMENT',
                    amount_paise=adj_paise,
                    idempotency_key=ledger_key,
                    gateway_event_id=event_id,
                    note=str(payload.get('reason', 'Approved financial adjustment')),
                )

        else:
            return {"error": f"Unsupported webhook event_type: {event_type}"}, 400

        webhook_event.processed = True
        webhook_event.save(update_fields=['processed'])

        progress = calculate_participant_steps(participant)
        recalculate_leaderboard_ranks()

        return {
            "status": "processed",
            "event_id": event_id,
            "steps_earned": progress.steps_earned,
            "eligible_net_contributions_paise": progress.eligible_net_contributions_paise,
            "remaining_paise": progress.remaining_paise,
            "completion_percentage": float(progress.completion_percentage),
        }, 200
