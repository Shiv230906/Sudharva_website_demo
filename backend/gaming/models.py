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
    name = models.CharField(max_length=50) # e.g. "5K", "10K", "21K"
    target_distance_km = models.DecimalField(max_digits=5, decimal_places=2) # 5.0, 10.0, 21.1
    target_steps = models.PositiveIntegerField() # e.g., 5000, 10000, 21000 or custom steps target
    description = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return f"{self.name} ({self.target_steps} steps)"

class Participant(models.Model):
    name = models.CharField(max_length=120)
    bib_number = models.CharField(max_length=20, unique=True)
    email = models.EmailField(unique=True)
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="participants")
    avatar_color = models.CharField(max_length=30, default="#EC4899") # Hex color or preset
    avatar_id = models.CharField(max_length=50, default="runner_01", blank=True)
    avatar_seed = models.CharField(max_length=100, default="1", blank=True)
    appearance_configuration = models.JSONField(default=dict, blank=True)
    gender = models.CharField(max_length=20, default="unspecified")
    city = models.CharField(max_length=100, default="Bengaluru")
    bio = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    is_logged_in_user = models.BooleanField(default=False) # For highlighting Rahul

    def __str__(self):
        return f"{self.name} (BIB: {self.bib_number})"

class Contribution(models.Model):
    STATUS_CHOICES = (
        ('VERIFIED', 'Verified'),
        ('PENDING', 'Pending'),
        ('FAILED', 'Failed'),
        ('CANCELLED', 'Cancelled'),
        ('REFUNDED', 'Refunded'),
    )
    TYPE_CHOICES = (
        ('SUPPORTER', 'Supporter Contribution'),
        ('REGISTRATION_FEE', 'Registration Fee'),
    )

    participant = models.ForeignKey(Participant, on_delete=models.CASCADE, related_name="contributions")
    supporter_name = models.CharField(max_length=120)
    supporter_message = models.TextField(blank=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    refunded_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))
    contribution_type = models.CharField(max_length=30, choices=TYPE_CHOICES, default='SUPPORTER')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='VERIFIED')
    transaction_id = models.CharField(max_length=100, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"₹{self.amount} for {self.participant.name} ({self.status})"

class StepProgress(models.Model):
    participant = models.OneToOneField(Participant, on_delete=models.CASCADE, related_name="step_progress")
    total_eligible_contributions = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal('0.00'))
    steps_earned = models.PositiveIntegerField(default=0)
    completion_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    current_rank = models.PositiveIntegerField(default=1)
    rank_change = models.IntegerField(default=0) # Positive for up, negative for down
    last_updated = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.participant.name}: {self.steps_earned} steps ({self.completion_percentage}%)"

class Achievement(models.Model):
    code = models.CharField(max_length=50, unique=True)
    title = models.CharField(max_length=120)
    description = models.TextField()
    required_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('25.00'))
    icon_name = models.CharField(max_length=50, default="medal")
    badge_color = models.CharField(max_length=50, default="purple") # soft color theme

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
