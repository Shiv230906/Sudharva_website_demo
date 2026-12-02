from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db.models import Q
from decimal import Decimal

from .models import (
    Participant, Category, Contribution, StepProgress,
    Achievement, ParticipantBadge, Certificate, GiftTracker
)
from .serializers import (
    ParticipantSerializer, LeaderboardEntrySerializer,
    CategorySerializer, ContributionSerializer
)
from .services import calculate_participant_steps, recalculate_leaderboard_ranks

class DashboardOverviewView(APIView):
    """
    Returns data needed for the Overview page (Rahul or specific participant).
    """
    def get(self, request):
        bib = request.query_params.get('bib', 'SUD-2027-01')
        try:
            participant = Participant.objects.get(bib_number=bib)
        except Participant.DoesNotExist:
            participant = Participant.objects.filter(is_logged_in_user=True).first()
            if not participant:
                participant = Participant.objects.first()

        if not participant:
            return Response({"error": "No participants found"}, status=status.HTTP_404_NOT_FOUND)

        serializer = ParticipantSerializer(participant)
        
        # Nearby runners on track (configurable ahead/behind, default 10)
        current_rank = participant.step_progress.current_rank
        ahead = int(request.query_params.get('ahead', 10))
        behind = int(request.query_params.get('behind', 10))
        nearby = Participant.objects.filter(
            category=participant.category,
            step_progress__current_rank__range=(max(1, current_rank - ahead), current_rank + behind)
        ).exclude(id=participant.id).order_by('step_progress__current_rank')
        nearby_serializer = LeaderboardEntrySerializer(nearby, many=True)

        # Peripheral counts for track indicators
        runners_ahead_count = Participant.objects.filter(
            category=participant.category,
            step_progress__current_rank__lt=current_rank
        ).count()
        runners_behind_count = Participant.objects.filter(
            category=participant.category,
            step_progress__current_rank__gt=current_rank
        ).count()

        # Community impact stats
        total_steps = sum(p.step_progress.steps_earned for p in Participant.objects.all())
        total_funds = sum(p.step_progress.total_eligible_contributions for p in Participant.objects.all())
        total_runners = Participant.objects.count()

        # Next achievement
        next_achievement = Achievement.objects.filter(
            required_percentage__gt=participant.step_progress.completion_percentage
        ).order_by('required_percentage').first()

        return Response({
            "participant": serializer.data,
            "nearby_runners": nearby_serializer.data,
            "runners_ahead_count": runners_ahead_count,
            "runners_behind_count": runners_behind_count,
            "next_achievement": {
                "title": next_achievement.title if next_achievement else "All Milestones Completed!",
                "required_percentage": next_achievement.required_percentage if next_achievement else 100,
                "description": next_achievement.description if next_achievement else "You have reached the finish line!"
            },
            "community_stats": {
                "total_steps": total_steps,
                "total_funds_raised": float(total_funds),
                "total_participants": total_runners,
                "active_cities": 8
            }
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
                Q(name__icontains=search_query) | Q(bib_number__icontains=search_query) | Q(city__icontains=search_query)
            )

        queryset = queryset.order_by('step_progress__current_rank', '-step_progress__steps_earned')
        total_count = queryset.count()

        # Top 3 Podium (for the current category filter)
        podium_qs = queryset[:3]
        podium_serializer = LeaderboardEntrySerializer(podium_qs, many=True)

        # Pagination for table
        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        table_participants = queryset[start_idx:end_idx]
        table_serializer = LeaderboardEntrySerializer(table_participants, many=True)

        # Logged-in user standing
        logged_in = Participant.objects.filter(is_logged_in_user=True).first()
        logged_in_data = LeaderboardEntrySerializer(logged_in).data if logged_in else None

        return Response({
            "podium": podium_serializer.data,
            "leaderboard": table_serializer.data,
            "current_user_summary": logged_in_data,
            "pagination": {
                "page": page,
                "page_size": page_size,
                "total_count": total_count,
                "total_pages": (total_count + page_size - 1) // page_size if page_size else 1
            }
        })

class ContributionCreateView(APIView):
    """
    Records a verified contribution and updates steps.
    Business rule:
    ₹5 eligible contribution = 1 step.
    Frontend does NOT calculate steps. Backend computes and saves.
    """
    def post(self, request):
        bib = request.data.get('bib_number')
        supporter_name = request.data.get('supporter_name', 'Anonymous Supporter')
        amount = Decimal(str(request.data.get('amount', '0.00')))
        message = request.data.get('supporter_message', '')
        contribution_type = request.data.get('contribution_type', 'SUPPORTER')
        status_val = request.data.get('status', 'VERIFIED')

        if amount <= Decimal('0.00'):
            return Response({"error": "Invalid amount"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            participant = Participant.objects.get(bib_number=bib)
        except Participant.DoesNotExist:
            return Response({"error": "Participant not found"}, status=status.HTTP_404_NOT_FOUND)

        import uuid
        tx_id = f"TXN-{uuid.uuid4().hex[:10].upper()}"

        contribution = Contribution.objects.create(
            participant=participant,
            supporter_name=supporter_name,
            supporter_message=message,
            amount=amount,
            contribution_type=contribution_type,
            status=status_val,
            transaction_id=tx_id
        )

        progress = calculate_participant_steps(participant)
        recalculate_leaderboard_ranks()

        return Response({
            "message": "Contribution processed successfully",
            "transaction_id": tx_id,
            "steps_earned": progress.steps_earned,
            "completion_percentage": float(progress.completion_percentage)
        }, status=status.HTTP_201_CREATED)

class AchievementsView(APIView):
    """
    Returns milestone progression, badges, certificate and gift tracking.
    """
    def get(self, request):
        bib = request.query_params.get('bib', 'SUD-2027-01')
        try:
            participant = Participant.objects.get(bib_number=bib)
        except Participant.DoesNotExist:
            participant = Participant.objects.filter(is_logged_in_user=True).first()

        if not participant:
            return Response({"error": "Participant not found"}, status=status.HTTP_404_NOT_FOUND)

        serializer = ParticipantSerializer(participant)

        # All badges with unlocked status for this participant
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
                "is_unlocked": participant_badges.get(ach.id, False)
            })

        # Recent activities (contributions & milestones)
        recent_contributions = participant.contributions.filter(status='VERIFIED').order_by('-created_at')[:5]
        activities = []
        for c in recent_contributions:
            activities.append({
                "type": "CONTRIBUTION",
                "title": f"₹{c.amount} contribution received from {c.supporter_name}",
                "description": f"Generated {int(c.amount // Decimal('5.00'))} steps for your marathon run!",
                "timestamp": c.created_at
            })

        return Response({
            "participant": serializer.data,
            "milestone_progression": {
                "starter_25": participant.step_progress.completion_percentage >= 25,
                "halfway_50": participant.step_progress.completion_percentage >= 50,
                "final_stretch_75": participant.step_progress.completion_percentage >= 75,
                "finisher_100": participant.step_progress.completion_percentage >= 100,
                "current_percentage": float(participant.step_progress.completion_percentage)
            },
            "badges": badges_data,
            "certificate": serializer.data.get('certificate'),
            "gift_tracking": serializer.data.get('gift_tracking'),
            "recent_activity": activities
        })
