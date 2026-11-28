from django.test import TestCase
from decimal import Decimal
from gaming.models import Category, Participant, Contribution, StepProgress, Achievement
from gaming.services import calculate_participant_steps, recalculate_leaderboard_ranks

class MarathonBusinessRuleTests(TestCase):
    def setUp(self):
        self.category = Category.objects.create(
            name="10K", target_distance_km=Decimal('10.0'), target_steps=10000
        )
        self.participant = Participant.objects.create(
            name="Rahul",
            bib_number="SUD-2027-01",
            email="rahul@test.com",
            category=self.category,
            is_logged_in_user=True
        )

    def test_eligible_supporter_contributions_calculate_steps(self):
        """Rule: Every ₹5 of eligible net supporter contribution generates 1 step."""
        Contribution.objects.create(
            participant=self.participant,
            supporter_name="Supporter 1",
            amount=Decimal('1250.00'),
            contribution_type='SUPPORTER',
            status='VERIFIED',
            transaction_id="TXN-TEST-1"
        )
        progress = calculate_participant_steps(self.participant)
        self.assertEqual(progress.steps_earned, 250)
        self.assertEqual(progress.completion_percentage, Decimal('2.50'))

    def test_registration_fees_do_not_generate_steps(self):
        """Rule: Registration fees must never generate steps."""
        Contribution.objects.create(
            participant=self.participant,
            supporter_name="Self",
            amount=Decimal('2500.00'),
            contribution_type='REGISTRATION_FEE',
            status='VERIFIED',
            transaction_id="TXN-FEE-1"
        )
        progress = calculate_participant_steps(self.participant)
        self.assertEqual(progress.steps_earned, 0)

    def test_pending_failed_cancelled_do_not_generate_steps(self):
        """Rule: Only verified contributions count."""
        for status_val in ['PENDING', 'FAILED', 'CANCELLED']:
            Contribution.objects.create(
                participant=self.participant,
                supporter_name="Tester",
                amount=Decimal('1000.00'),
                contribution_type='SUPPORTER',
                status=status_val,
                transaction_id=f"TXN-{status_val}"
            )
        progress = calculate_participant_steps(self.participant)
        self.assertEqual(progress.steps_earned, 0)

    def test_refunds_are_deducted(self):
        """Rule: Net eligible = amount - refunded_amount."""
        Contribution.objects.create(
            participant=self.participant,
            supporter_name="Donor",
            amount=Decimal('1000.00'),
            refunded_amount=Decimal('200.00'), # Net 800 -> 160 steps
            contribution_type='SUPPORTER',
            status='VERIFIED',
            transaction_id="TXN-REFUND-1"
        )
        progress = calculate_participant_steps(self.participant)
        self.assertEqual(progress.steps_earned, 160)
