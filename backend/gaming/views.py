import json
import uuid
from decimal import Decimal
from django.conf import settings
from django.db.models import Q, Sum
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Achievement, Contribution, Participant, StepProgress
from .serializers import LeaderboardEntrySerializer, ParticipantSerializer
from .services import process_payment_webhook_event, verify_webhook_signature


class DashboardOverviewView(APIView):
    """
    Returns overview metrics, nearby runners, pending contributions, and community impact.
    """
    def get(self, request):
        bib = request.query_params.get('bib', 'SUD-2027-01')
        try:
            participant = Participant.objects.select_related('category', 'step_progress').get(bib_number=bib)
        except Participant.DoesNotExist:
            participant = (
                Participant.objects.select_related('category', 'step_progress')
                .filter(is_logged_in_user=True)
                .first()
                or Participant.objects.select_related('category', 'step_progress').first()
            )

        if not participant:
            return Response({"error": "No participants found"}, status=status.HTTP_404_NOT_FOUND)

        serializer = ParticipantSerializer(participant)
        progress = getattr(participant, 'step_progress', None)
        current_rank = progress.current_rank if progress else 1

        # Nearby runners on track (default 12 ahead + 12 behind -> 25 total visible runners)
        ahead = int(request.query_params.get('ahead', 12))
        behind = int(request.query_params.get('behind', 12))
        target_neighbors = ahead + behind

        ahead_qs = list(
            Participant.objects.select_related('category', 'step_progress')
            .filter(category=participant.category, step_progress__current_rank__lt=current_rank)
            .exclude(id=participant.id)
            .order_by('-step_progress__current_rank')[:ahead]
        )
        behind_qs = list(
            Participant.objects.select_related('category', 'step_progress')
            .filter(category=participant.category, step_progress__current_rank__gt=current_rank)
            .exclude(id=participant.id)
            .order_by('step_progress__current_rank')[:behind]
        )

        # Fill gracefully from opposite side if participant is near start or end of leaderboard
        if len(ahead_qs) + len(behind_qs) < target_neighbors:
            excluded_ids = [participant.id] + [p.id for p in ahead_qs] + [p.id for p in behind_qs]
            remaining_needed = target_neighbors - (len(ahead_qs) + len(behind_qs))
            extra_ahead = list(
                Participant.objects.select_related('category', 'step_progress')
                .filter(category=participant.category, step_progress__current_rank__lt=current_rank)
                .exclude(id__in=excluded_ids)
                .order_by('-step_progress__current_rank')[:remaining_needed]
            )
            ahead_qs.extend(extra_ahead)
            remaining_needed -= len(extra_ahead)
            if remaining_needed > 0:
                excluded_ids.extend(p.id for p in extra_ahead)
                extra_behind = list(
                    Participant.objects.select_related('category', 'step_progress')
                    .filter(category=participant.category, step_progress__current_rank__gt=current_rank)
                    .exclude(id__in=excluded_ids)
                    .order_by('step_progress__current_rank')[:remaining_needed]
                )
                behind_qs.extend(extra_behind)

        nearby = sorted(ahead_qs + behind_qs, key=lambda p: p.step_progress.current_rank)
        nearby_serializer = LeaderboardEntrySerializer(nearby, many=True)

        runners_ahead_count = Participant.objects.filter(
            category=participant.category,
            step_progress__current_rank__lt=current_rank,
        ).count()
        runners_behind_count = Participant.objects.filter(
            category=participant.category,
            step_progress__current_rank__gt=current_rank,
        ).count()

        pending_agg = participant.contributions.filter(
            status='PENDING', contribution_type='SUPPORTER'
        ).aggregate(total=Sum('amount'))
        pending_rupees = float(pending_agg['total'] or Decimal('0.00'))

        agg_stats = StepProgress.objects.aggregate(
            total_steps=Sum('steps_earned'),
            total_funds=Sum('total_eligible_contributions'),
        )
        total_steps = int(agg_stats['total_steps'] or 0)
        total_funds = float(agg_stats['total_funds'] or Decimal('0.00'))
        total_runners = Participant.objects.count()
        active_cities = Participant.objects.values('city').distinct().count()

        current_pct = progress.completion_percentage if progress else Decimal('0.00')
        next_achievement = (
            Achievement.objects.filter(required_percentage__gt=current_pct)
            .order_by('required_percentage')
            .first()
        )

        return Response({
            "participant": serializer.data,
            "nearby_runners": nearby_serializer.data,
            "runners_ahead_count": runners_ahead_count,
            "runners_behind_count": runners_behind_count,
            "pending_contributions_rupees": pending_rupees,
            "next_achievement": {
                "title": next_achievement.title if next_achievement else "All Milestones Completed!",
                "required_percentage": float(next_achievement.required_percentage) if next_achievement else 100,
                "description": next_achievement.description if next_achievement else "You have reached the finish line!",
            },
            "community_stats": {
                "total_steps": total_steps,
                "total_funds_raised": total_funds,
                "total_participants": total_runners,
                "active_cities": active_cities,
            },
        })


class LeaderboardView(APIView):
    """
    Returns podium, ranking table, category filters, search and pagination.
    """
    def get(self, request):
        category_name = request.query_params.get('category', 'all')
        search_query = request.query_params.get('search', '').strip()
        page = int(request.query_params.get('page', 1))
        page_size = int(request.query_params.get('page_size', 10))

        queryset = Participant.objects.select_related('category', 'step_progress').all()

        if category_name and category_name.lower() != 'all':
            queryset = queryset.filter(category__name__iexact=category_name)

        if search_query:
            queryset = queryset.filter(
                Q(name__icontains=search_query)
                | Q(bib_number__icontains=search_query)
                | Q(city__icontains=search_query)
            )

        queryset = queryset.order_by('step_progress__current_rank', '-step_progress__steps_earned')
        total_count = queryset.count()

        podium_qs = queryset[:3]
        podium_serializer = LeaderboardEntrySerializer(podium_qs, many=True)

        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        table_serializer = LeaderboardEntrySerializer(queryset[start_idx:end_idx], many=True)

        logged_in = (
            Participant.objects.select_related('category', 'step_progress')
            .filter(is_logged_in_user=True)
            .first()
        )
        logged_in_data = LeaderboardEntrySerializer(logged_in).data if logged_in else None

        return Response({
            "podium": podium_serializer.data,
            "leaderboard": table_serializer.data,
            "current_user_summary": logged_in_data,
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total_count": total_count,
                "total_pages": (total_count + page_size - 1) // page_size if page_size else 1,
            },
        })


class ContributionInitiateView(APIView):
    """
    Creates a PENDING contribution order ready for authoritative payment gateway confirmation.
    Never credits steps until a signed payment gateway webhook verifies the transaction.
    """
    def post(self, request):
        bib = request.data.get('bib_number')
        supporter_name = request.data.get('supporter_name', 'Anonymous Supporter')
        message = request.data.get('supporter_message', '')
        contribution_type = request.data.get('contribution_type', 'SUPPORTER')
        currency = str(request.data.get('currency', 'INR')).upper()

        try:
            amount = Decimal(str(request.data.get('amount', '0.00')))
        except Exception:
            return Response({"error": "Invalid amount format"}, status=status.HTTP_400_BAD_REQUEST)

        if amount <= Decimal('0.00'):
            return Response({"error": "Amount must be greater than 0"}, status=status.HTTP_400_BAD_REQUEST)

        if contribution_type not in ('SUPPORTER', 'REGISTRATION_FEE'):
            return Response({"error": "Invalid contribution_type"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            participant = Participant.objects.get(bib_number=bib)
        except Participant.DoesNotExist:
            return Response({"error": "Participant not found"}, status=status.HTTP_404_NOT_FOUND)

        amount_paise = int((amount * 100).to_integral_value())
        tx_id = f"TXN-{uuid.uuid4().hex[:12].upper()}"
        order_id = f"order_{uuid.uuid4().hex[:14]}"

        contribution = Contribution.objects.create(
            participant=participant,
            supporter_name=supporter_name,
            supporter_message=message,
            amount=amount.quantize(Decimal('0.01')),
            amount_paise=amount_paise,
            currency=currency,
            campaign_code=getattr(settings, 'CAMPAIGN_CODE', 'SUDHARVA-2027'),
            contribution_type=contribution_type,
            status='PENDING',  # Strictly PENDING until gateway webhook verifies!
            transaction_id=tx_id,
            gateway_order_id=order_id,
        )

        return Response({
            "message": "Pending contribution order initiated; awaiting gateway verification.",
            "transaction_id": contribution.transaction_id,
            "gateway_order_id": contribution.gateway_order_id,
            "amount_paise": contribution.amount_paise,
            "currency": contribution.currency,
            "campaign_code": contribution.campaign_code,
            "status": contribution.status,
            "steps_earned": participant.step_progress.steps_earned if hasattr(participant, 'step_progress') else 0,
        }, status=status.HTTP_201_CREATED)


class PaymentWebhookView(APIView):
    """
    Receives signed payment gateway webhook events (captured / failed / refund / chargeback).
    Rejects unsigned/invalid requests and deduplicates replayed webhooks cleanly.
    """
    def post(self, request):
        raw_body = request.body
        signature = (
            request.headers.get('X-Sudharva-Signature')
            or request.headers.get('X-Razorpay-Signature')
            or ''
        )
        sig_valid = verify_webhook_signature(raw_body, signature)

        try:
            payload = json.loads(raw_body.decode('utf-8')) if raw_body else dict(request.data)
        except Exception:
            return Response({"error": "Invalid JSON webhook payload"}, status=status.HTTP_400_BAD_REQUEST)

        event_id = str(payload.get('event_id', ''))
        event_type = str(payload.get('event_type', ''))

        body, code = process_payment_webhook_event(
            event_id=event_id,
            event_type=event_type,
            payload=payload,
            signature_valid=sig_valid,
        )
        return Response(body, status=code)


class AchievementsView(APIView):
    """
    Returns milestone progression, badges, certificate and gift tracking.
    """
    def get(self, request):
        bib = request.query_params.get('bib', 'SUD-2027-01')
        try:
            participant = Participant.objects.select_related('category', 'step_progress').get(bib_number=bib)
        except Participant.DoesNotExist:
            participant = (
                Participant.objects.select_related('category', 'step_progress')
                .filter(is_logged_in_user=True)
                .first()
            )

        if not participant:
            return Response({"error": "Participant not found"}, status=status.HTTP_404_NOT_FOUND)

        serializer = ParticipantSerializer(participant)

        all_achievements = Achievement.objects.all().order_by('required_percentage')
        participant_badges = {b.achievement.id: b.is_unlocked for b in participant.badges.all()}

        badges_data = []
        for ach in all_achievements:
            badges_data.append({
                "id": ach.id,
                "code": ach.code,
                "title": ach.title,
                "description": ach.description,
                "required_percentage": float(ach.required_percentage),
                "badge_color": ach.badge_color,
                "icon_name": ach.icon_name,
                "is_unlocked": participant_badges.get(ach.id, False),
            })

        recent_contributions = participant.contributions.filter(status='VERIFIED').order_by('-created_at')[:5]
        rate_paise = int(getattr(settings, 'STEP_CONVERSION_RATE_PAISE', 500))
        activities = []
        for c in recent_contributions:
            paise = c.amount_paise or int((c.amount * 100).to_integral_value())
            activities.append({
                "type": "CONTRIBUTION",
                "title": f"₹{c.amount} contribution received from {c.supporter_name}",
                "description": (
                    f"Generated {paise // rate_paise} steps for your marathon run!"
                    if c.contribution_type == 'SUPPORTER'
                    else "Registration payment verified."
                ),
                "timestamp": c.created_at,
            })

        current_pct = participant.step_progress.completion_percentage
        return Response({
            "participant": serializer.data,
            "milestone_progression": {
                "starter_25": current_pct >= 25,
                "halfway_50": current_pct >= 50,
                "final_stretch_75": current_pct >= 75,
                "finisher_100": current_pct >= 100,
                "current_percentage": float(current_pct),
            },
            "badges": badges_data,
            "certificate": serializer.data.get('certificate'),
            "gift_tracking": serializer.data.get('gift_tracking'),
            "recent_activity": activities,
        })
