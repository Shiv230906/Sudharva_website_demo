from decimal import Decimal
from django.db.models import Sum, F
from .models import Contribution, StepProgress, Participant, ParticipantBadge, Achievement, Certificate

STEP_CONTRIBUTION_RATE = Decimal('5.00') # 1 step per Rs. 5

def calculate_participant_steps(participant: Participant):
    """
    Business rule:
    Every Rs 5 of eligible net supporter contributions generates one step.
    - Registration fees NEVER generate steps.
    - Pending, failed, cancelled payments do NOT count.
    - Only VERIFIED eligible contributions count.
    - Net contribution = amount - refunded_amount.
    """
    eligible_contributions = participant.contributions.filter(
        status='VERIFIED',
        contribution_type='SUPPORTER'
    )
    
    total_net = Decimal('0.00')
    for c in eligible_contributions:
        net_amt = c.amount - (c.refunded_amount or Decimal('0.00'))
        if net_amt > Decimal('0.00'):
            total_net += net_amt

    steps = int(total_net // STEP_CONTRIBUTION_RATE)
    target_steps = participant.category.target_steps or 10000
    completion = min(Decimal('100.00'), (Decimal(steps) / Decimal(target_steps)) * Decimal('100.00'))

    # Update or create step progress
    progress, _ = StepProgress.objects.get_or_create(participant=participant)
    progress.total_eligible_contributions = total_net
    progress.steps_earned = steps
    progress.completion_percentage = round(completion, 2)
    progress.save()

    # Check and unlock achievements
    check_and_unlock_milestones(participant, completion)

    return progress

def check_and_unlock_milestones(participant: Participant, completion_percentage: Decimal):
    achievements = Achievement.objects.all()
    for ach in achievements:
        if completion_percentage >= ach.required_percentage:
            badge, created = ParticipantBadge.objects.get_or_create(
                participant=participant,
                achievement=ach
            )
            if not badge.is_unlocked:
                badge.is_unlocked = True
                badge.save()

    if completion_percentage >= Decimal('100.00'):
        cert, _ = Certificate.objects.get_or_create(
            participant=participant,
            defaults={'certificate_code': f"SUD-2027-{participant.bib_number}"}
        )
        cert.is_issued = True
        cert.save()

def recalculate_leaderboard_ranks(category_name=None):
    """
    Calculates rankings based on steps_earned descending.
    """
    participants = Participant.objects.all()
    if category_name:
        participants = participants.filter(category__name=category_name)
    
    # Sort by steps_earned descending
    progress_records = StepProgress.objects.filter(participant__in=participants).order_by('-steps_earned', 'last_updated')
    
    current_rank = 1
    for p in progress_records:
        old_rank = p.current_rank
        p.current_rank = current_rank
        # rank_change: positive if moved up (e.g. from 5 to 2 is +3)
        p.rank_change = (old_rank - current_rank) if old_rank > 0 else 0
        p.save()
        current_rank += 1
