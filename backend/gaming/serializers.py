from rest_framework import serializers
from django.conf import settings
from .models import (
    Participant, Category, Contribution, StepProgress,
    Achievement, ParticipantBadge, Certificate, GiftTracker
)
from .services import resolve_valid_avatar_id


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'


class ContributionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Contribution
        fields = '__all__'


class StepProgressSerializer(serializers.ModelSerializer):
    conversion_rate_paise = serializers.SerializerMethodField()

    class Meta:
        model = StepProgress
        fields = [
            'id',
            'eligible_net_contributions_paise',
            'remaining_paise',
            'conversion_rate_paise',
            'total_eligible_contributions',
            'steps_earned',
            'completion_percentage',
            'current_rank',
            'rank_change',
            'last_updated',
        ]

    def get_conversion_rate_paise(self, _obj):
        return int(getattr(settings, 'STEP_CONVERSION_RATE_PAISE', 500))


class AchievementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Achievement
        fields = '__all__'


class ParticipantBadgeSerializer(serializers.ModelSerializer):
    achievement = AchievementSerializer(read_only=True)

    class Meta:
        model = ParticipantBadge
        fields = ['id', 'achievement', 'unlocked_at', 'is_unlocked']


class CertificateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certificate
        fields = '__all__'


class GiftTrackerSerializer(serializers.ModelSerializer):
    class Meta:
        model = GiftTracker
        fields = '__all__'


class ParticipantSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    step_progress = StepProgressSerializer(read_only=True)
    badges = ParticipantBadgeSerializer(many=True, read_only=True)
    certificate = CertificateSerializer(read_only=True)
    gift_tracking = GiftTrackerSerializer(read_only=True)
    avatar_id = serializers.SerializerMethodField()

    class Meta:
        model = Participant
        fields = [
            'id', 'name', 'bib_number', 'email', 'category',
            'avatar_color', 'avatar_id', 'avatar_seed', 'appearance_configuration',
            'gender', 'city', 'bio',
            'created_at', 'is_logged_in_user',
            'step_progress', 'badges', 'certificate', 'gift_tracking'
        ]

    def get_avatar_id(self, obj):
        return resolve_valid_avatar_id(obj.avatar_id, obj.id, obj.avatar_seed)


class LeaderboardEntrySerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name')
    target_steps = serializers.IntegerField(source='category.target_steps')
    steps_earned = serializers.IntegerField(source='step_progress.steps_earned')
    completion_percentage = serializers.DecimalField(
        source='step_progress.completion_percentage', max_digits=5, decimal_places=2
    )
    rank = serializers.IntegerField(source='step_progress.current_rank')
    rank_change = serializers.IntegerField(source='step_progress.rank_change')
    avatar_id = serializers.SerializerMethodField()

    class Meta:
        model = Participant
        fields = [
            'id', 'name', 'bib_number', 'category_name', 'target_steps',
            'steps_earned', 'completion_percentage', 'rank', 'rank_change',
            'avatar_color', 'avatar_id', 'avatar_seed', 'appearance_configuration',
            'city', 'is_logged_in_user'
        ]

    def get_avatar_id(self, obj):
        return resolve_valid_avatar_id(obj.avatar_id, obj.id, obj.avatar_seed)
