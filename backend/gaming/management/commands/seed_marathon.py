from django.core.management.base import BaseCommand
from decimal import Decimal
from django.utils import timezone
from datetime import timedelta

from gaming.models import (
    Event, Category, Participant, Contribution, StepProgress,
    Achievement, ParticipantBadge, Certificate, GiftTracker
)
from gaming.services import calculate_participant_steps, recalculate_leaderboard_ranks

class Command(BaseCommand):
    help = 'Seeds initial realistic data for SUDHARVA Marathon 2027'

    def handle(self, *args, **options):
        self.stdout.write("Seeding SUDHARVA Marathon data...")

        # Clear existing
        Participant.objects.all().delete()
        Category.objects.all().delete()
        Achievement.objects.all().delete()
        Event.objects.all().delete()

        # 1. Event
        event = Event.objects.create(
            title="SUDHARVA MARATHON 2027",
            description="Empowering lives one step at a time. Every ₹5 contributed counts as 1 step on our virtual track.",
            start_date=timezone.now(),
            end_date=timezone.now() + timedelta(days=90),
            is_active=True
        )

        # 2. Categories
        cat_5k = Category.objects.create(name="5K", target_distance_km=Decimal('5.0'), target_steps=5000, description="Sprint to support education")
        cat_10k = Category.objects.create(name="10K", target_distance_km=Decimal('10.0'), target_steps=10000, description="Half challenge for rural healthcare")
        cat_21k = Category.objects.create(name="21K", target_distance_km=Decimal('21.1'), target_steps=21000, description="Half marathon full impact")

        # 3. Achievements
        achievements_data = [
            ("STARTER", "25% Starter", "Completed your first quarter of the marathon journey!", Decimal('25.0'), "starter", "#3B82F6"),
            ("HALFWAY", "50% Halfway Hero", "Crossed the midpoint! More than halfway to the finish line.", Decimal('50.0'), "halfway", "#8B5CF6"),
            ("FINAL_STRETCH", "75% Final Stretch", "Into the final phase! Eyes firmly set on victory.", Decimal('75.0'), "stretch", "#EC4899"),
            ("FINISHER", "100% Finisher", "Celebrated champion! You finished the Sudharva Marathon.", Decimal('100.0'), "finisher", "#10B981"),
            ("COMMUNITY_HERO", "Community Trailblazer", "Inspired over 15 unique donors to back your run.", Decimal('40.0'), "community", "#6366F1"),
            ("IMPACT_DYNAMO", "Impact Dynamo", "Pledged maximum community engagement and continuous pace.", Decimal('60.0'), "dynamo", "#F43F5E"),
        ]

        created_achievements = []
        for code, title, desc, req_pct, icon, color in achievements_data:
            ach = Achievement.objects.create(
                code=code,
                title=title,
                description=desc,
                required_percentage=req_pct,
                icon_name=icon,
                badge_color=color
            )
            created_achievements.append(ach)

        # 4. 10 Sample Participants as requested:
        # Rahul, Arjun, Neha, Kavya, Meera, Dev, Isha, Rohan, Ananya, Vikram
        participants_data = [
            {"name": "Rahul", "bib": "SUD-2027-01", "email": "rahul@example.com", "cat": cat_10k, "color": "#E11D48", "avatar_id": "runner_01", "avatar_seed": "100", "gender": "male", "city": "Bengaluru", "is_logged": True, "contributions": [12500, 15000, 10500, 7000]}, # 45,000 -> 9,000 steps (90%)
            {"name": "Arjun", "bib": "SUD-2027-02", "email": "arjun@example.com", "cat": cat_10k, "color": "#2563EB", "avatar_id": "runner_11", "avatar_seed": "101", "gender": "male", "city": "Mumbai", "is_logged": False, "contributions": [20000, 18000, 11000]}, # 49,000 -> 9,800 steps (98%)
            {"name": "Neha", "bib": "SUD-2027-03", "email": "neha@example.com", "cat": cat_10k, "color": "#EC4899", "avatar_id": "runner_02", "avatar_seed": "102", "gender": "female", "city": "Delhi", "is_logged": False, "contributions": [22000, 15000, 10000]}, # 47,000 -> 9,400 steps (94%)
            {"name": "Kavya", "bib": "SUD-2027-04", "email": "kavya@example.com", "cat": cat_10k, "color": "#8B5CF6", "avatar_id": "runner_04", "avatar_seed": "104", "gender": "female", "city": "Chennai", "is_logged": False, "contributions": [15000, 12000, 13000]}, # 40,000 -> 8,000 steps (80%)
            {"name": "Meera", "bib": "SUD-2027-05", "email": "meera@example.com", "cat": cat_5k, "color": "#EA580C", "avatar_id": "runner_07", "avatar_seed": "107", "gender": "female", "city": "Pune", "is_logged": False, "contributions": [12000, 8000]}, # 20,000 -> 4,000 steps (80%)
            {"name": "Dev", "bib": "SUD-2027-06", "email": "dev@example.com", "cat": cat_10k, "color": "#EAB308", "avatar_id": "runner_03", "avatar_seed": "103", "gender": "male", "city": "Hyderabad", "is_logged": False, "contributions": [18000, 15000]}, # 33,000 -> 6,600 steps (66%)
            {"name": "Isha", "bib": "SUD-2027-07", "email": "isha@example.com", "cat": cat_21k, "color": "#0D9488", "avatar_id": "runner_05", "avatar_seed": "105", "gender": "female", "city": "Kolkata", "is_logged": False, "contributions": [35000, 25000, 15000]}, # 75,000 -> 15,000 steps (71.4%)
            {"name": "Rohan", "bib": "SUD-2027-08", "email": "rohan@example.com", "cat": cat_5k, "color": "#1D4ED8", "avatar_id": "runner_08", "avatar_seed": "108", "gender": "male", "city": "Jaipur", "is_logged": False, "contributions": [15000, 10000]}, # 25,000 -> 5,000 steps (100%)
            {"name": "Ananya", "bib": "SUD-2027-09", "email": "ananya@example.com", "cat": cat_10k, "color": "#A78BFA", "avatar_id": "runner_09", "avatar_seed": "109", "gender": "female", "city": "Ahmedabad", "is_logged": False, "contributions": [14000, 10000, 8000]}, # 32,000 -> 6,400 steps (64%)
            {"name": "Vikram", "bib": "SUD-2027-10", "email": "vikram@example.com", "cat": cat_21k, "color": "#991B1B", "avatar_id": "runner_06", "avatar_seed": "106", "gender": "male", "city": "Chandigarh", "is_logged": False, "contributions": [45000, 30000]}, # 75,000 -> 15,000 steps (71.4%)
        ]

        for p_info in participants_data:
            p = Participant.objects.create(
                name=p_info["name"],
                bib_number=p_info["bib"],
                email=p_info["email"],
                category=p_info["cat"],
                avatar_color=p_info["color"],
                avatar_id=p_info["avatar_id"],
                avatar_seed=p_info["avatar_seed"],
                gender=p_info["gender"],
                city=p_info["city"],
                is_logged_in_user=p_info["is_logged"]
            )

            # Add contributions
            supporters = ["Aditi Rao", "Kunal Shah", "Pooja Hegde", "Siddharth Roy", "Amitabh K."]
            for idx, amt in enumerate(p_info["contributions"]):
                Contribution.objects.create(
                    participant=p,
                    supporter_name=supporters[idx % len(supporters)],
                    supporter_message=f"Cheering you on for Sudharva Marathon 2027!",
                    amount=Decimal(str(amt)),
                    contribution_type='SUPPORTER',
                    status='VERIFIED',
                    transaction_id=f"TXN-{p.bib_number}-{idx+1}"
                )

            # Gift tracker
            GiftTracker.objects.create(
                participant=p,
                item_name="Official Sudharva Finisher Kit & Medal",
                tracking_number=f"BD784920{p.id}",
                courier_partner="Blue Dart Logistics",
                status="DISPATCHED" if p.is_logged_in_user else "PROCESSING",
                shipping_address="Brigade Road, Bengaluru, Karnataka, 560025",
                estimated_delivery=timezone.now().date() + timedelta(days=5)
            )

            # Certificate
            Certificate.objects.create(
                participant=p,
                certificate_code=f"SUD-2027-{p.bib_number}",
                is_issued=True,
                download_url=f"/certificates/SUD-2027-{p.bib_number}.pdf"
            )

            calculate_participant_steps(p)

        recalculate_leaderboard_ranks()
        self.stdout.write(self.style.SUCCESS("Successfully seeded all 10 participants with realistic data!"))
