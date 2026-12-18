from django.contrib import admin
from .models import (
    Event,
    Category,
    Participant,
    Contribution,
    ContributionLedgerEntry,
    PaymentWebhookEvent,
    StepProgress,
    Achievement,
    ParticipantBadge,
    Certificate,
    GiftTracker,
)

admin.site.register(Event)
admin.site.register(Category)
admin.site.register(Participant)
admin.site.register(Contribution)
admin.site.register(ContributionLedgerEntry)
admin.site.register(PaymentWebhookEvent)
admin.site.register(StepProgress)
admin.site.register(Achievement)
admin.site.register(ParticipantBadge)
admin.site.register(Certificate)
admin.site.register(GiftTracker)
