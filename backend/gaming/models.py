from django.db import models
from django.utils import timezone
from decimal import Decimal


class Event(models.Model):
    title = models.CharField(max_length=200, default="SUDHARVA MARATHON 2027")
    description = models.TextField(blank=True)
    start_date = models.DateTimeField(default=timezone.now)
    end_date = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.title


class Category(models.Model):
    name = models.CharField(max_length=50)  # e.g. "5K", "10K", "21K"
    target_distance_km = models.DecimalField(max_digits=5, decimal_places=2)
    target_steps = models.PositiveIntegerField()
    description = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return f"{self.name} ({self.target_steps} steps)"


class Participant(models.Model):
    name = models.CharField(max_length=120)
    bib_number = models.CharField(max_length=20, unique=True)
    email = models.EmailField(unique=True)
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="participants")
    avatar_color = models.CharField(max_length=30, default="#EC4899")
    avatar_id = models.CharField(max_length=50, default="runner_01", blank=True)
    avatar_seed = models.CharField(max_length=100, default="1", blank=True)
    appearance_configuration = models.JSONField(default=dict, blank=True)
    gender = models.CharField(max_length=20, default="unspecified")
    city = models.CharField(max_length=100, default="Bengaluru")
    bio = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    is_logged_in_user = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.name} (BIB: {self.bib_number})"


class Contribution(models.Model):
    STATUS_CHOICES = (
        ('VERIFIED', 'Verified'),
        ('PENDING', 'Pending'),
        ('FAILED', 'Failed'),
        ('CANCELLED', 'Cancelled'),
        ('REFUNDED', 'Refunded'),
        ('CHARGEBACK', 'Chargeback'),
    )
    TYPE_CHOICES = (
        ('SUPPORTER', 'Supporter Contribution'),
        ('REGISTRATION_FEE', 'Registration Fee'),
    )

    participant = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="contributions")
    supporter_name = models.CharField(max_length=120)
    supporter_message = models.TextField(blank=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    amount_paise = models.PositiveBigIntegerField(default=0)
    refunded_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    currency = models.CharField(max_length=10, default='INR')
    campaign_code = models.CharField(max_length=50, default='SUDHARVA-2027')
    contribution_type = models.CharField(max_length=30, choices=TYPE_CHOICES, default='SUPPORTER')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PENDING')
    transaction_id = models.CharField(max_length=100, unique=True)
    gateway_name = models.CharField(max_length=30, default='RAZORPAY', blank=True)
    gateway_order_id = models.CharField(max_length=120, blank=True, db_index=True)
    gateway_payment_id = models.CharField(max_length=120, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if self.amount is not None and not self.amount_paise:
            self.amount_paise = int((Decimal(str(self.amount)) * 100).to_integral_value())
        elif self.amount_paise and (self.amount is None or self.amount == Decimal('0.00')):
            self.amount = (Decimal(self.amount_paise) / Decimal(100)).quantize(Decimal('0.01'))
        super().save(*args, **kwargs)

    def __str__(self):
        return f"₹{self.amount} for {self.participant.name} ({self.status})"


class ContributionLedgerEntry(models.Model):
    """
    Append-only financial ledger for step-eligible funds.
    Historical rows are never overwritten; refunds/chargebacks/adjustments append signed entries.
    """
    ENTRY_TYPES = (
        ('CREDIT', 'Verified Payment Credit'),
        ('REFUND', 'Confirmed Refund Debit'),
        ('CHARGEBACK', 'Chargeback Reversal'),
        ('ADJUSTMENT', 'Financial Adjustment'),
    )

    participant = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="ledger_entries")
    contribution = models.ForeignKey(
        Contribution, on_delete=models.CASCADE, related_name="ledger_entries", null=True, blank=True
    )
    entry_type = models.CharField(max_length=20, choices=ENTRY_TYPES)
    amount_paise = models.BigIntegerField()  # Positive for credit, negative for refund/chargeback
    idempotency_key = models.CharField(max_length=160, unique=True)
    gateway_event_id = models.CharField(max_length=160, blank=True)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at', 'id']

    def __str__(self):
        return f"{self.entry_type} {self.amount_paise}p -> {self.participant.bib_number}"


class PaymentWebhookEvent(models.Model):
    """
    Audit log and idempotency registry for signed payment gateway webhooks.
    """
    event_id = models.CharField(max_length=160, unique=True)
    event_type = models.CharField(max_length=80)
    gateway_order_id = models.CharField(max_length=120, blank=True, db_index=True)
    gateway_payment_id = models.CharField(max_length=120, blank=True)
    signature_valid = models.BooleanField(default=False)
    processed = models.BooleanField(default=False)
    payload = models.JSONField(default=dict)
    received_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.event_id} ({self.event_type}) processed={self.processed}"


class StepProgress(models.Model):
    participant = models.OneToOneField(Participant, on_delete=models.CASCADE, related_name="step_progress")
    eligible_net_contributions_paise = models.BigIntegerField(default=0)
    remaining_paise = models.PositiveIntegerField(default=0)
    total_eligible_contributions = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    steps_earned = models.PositiveIntegerField(default=0)
    completion_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    current_rank = models.PositiveIntegerField(default=1)
    rank_change = models.IntegerField(default=0)
    last_updated = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.participant.name}: {self.steps_earned} steps ({self.completion_percentage}%)"


class Achievement(models.Model):
    code = models.CharField(max_length=50, unique=True)
    title = models.CharField(max_length=120)
    description = models.TextField()
    required_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('25.00'))
    icon_name = models.CharField(max_length=50, default="medal")
    badge_color = models.CharField(max_length=50, default="purple")

    def __str__(self):
        return self.title


class ParticipantBadge(models.Model):
    participant = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="badges")
    achievement = models.ForeignKey(Achievement, on_delete=models.CASCADE)
    unlocked_at = models.DateTimeField(null=True, blank=True)
    is_unlocked = models.BooleanField(default=False)

    class Meta:
        unique_together = ('participant', 'achievement')

    def __str__(self):
        return f"{self.participant.name} - {self.achievement.title} ({'Unlocked' if self.is_unlocked else 'Locked'})"


class Certificate(models.Model):
    participant = models.OneToOneField(Participant, on_delete=models.CASCADE, related_name="certificate")
    certificate_code = models.CharField(max_length=50, unique=True)
    issue_date = models.DateField(auto_now_add=True)
    is_issued = models.BooleanField(default=False)
    download_url = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return f"Certificate for {self.participant.name}"


class GiftTracker(models.Model):
    GIFT_STATUS = (
        ('PROCESSING', 'Processing'),
        ('DISPATCHED', 'Dispatched'),
        ('IN_TRANSIT', 'In Transit'),
        ('DELIVERED', 'Delivered'),
    )
    participant = models.OneToOneField(Participant, on_delete=models.CASCADE, related_name="gift_tracking")
    item_name = models.CharField(max_length=120, default="Official Sudharva Finisher Kit & Medal")
    tracking_number = models.CharField(max_length=100, blank=True)
    courier_partner = models.CharField(max_length=100, default="Blue Dart Logistics")
    status = models.CharField(max_length=30, choices=GIFT_STATUS, default='PROCESSING')
    shipping_address = models.TextField(blank=True)
    estimated_delivery = models.DateField(null=True, blank=True)

    def __str__(self):
        return f"{self.item_name} for {self.participant.name} ({self.status})"
