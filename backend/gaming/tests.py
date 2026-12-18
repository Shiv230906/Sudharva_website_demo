import json
from decimal import Decimal
from django.test import Client, TestCase
from gaming.models import (
    Category,
    Contribution,
    ContributionLedgerEntry,
    Participant,
    PaymentWebhookEvent,
    StepProgress,
)
from gaming.services import (
    VALID_AVATAR_IDS,
    calculate_participant_steps,
    compute_hmac_signature,
    process_payment_webhook_event,
    resolve_valid_avatar_id,
)


class MarathonBusinessRuleAndPaymentTests(TestCase):
    def setUp(self):
        self.client = Client()
        self.category = Category.objects.create(
            name="10K",
            target_distance_km=Decimal("10.0"),
            target_steps=500,
        )
        self.participant = Participant.objects.create(
            name="Rahul",
            bib_number="SUD-2027-01",
            email="rahul@test.com",
            category=self.category,
            avatar_id="runner_01",
            avatar_seed="100",
            is_logged_in_user=True,
        )
        StepProgress.objects.create(participant=self.participant)

    def _signed_webhook(self, payload: dict):
        raw = json.dumps(payload).encode("utf-8")
        sig = compute_hmac_signature(raw)
        return self.client.post(
            "/api/gaming/payments/webhook/",
            data=raw,
            content_type="application/json",
            HTTP_X_SUDHARVA_SIGNATURE=sig,
        )

    def _initiate_and_capture(self, amount_rupees: str, event_id: str, contribution_type="SUPPORTER"):
        res_init = self.client.post(
            "/api/gaming/contributions/initiate/",
            data=json.dumps({
                "bib_number": self.participant.bib_number,
                "amount": amount_rupees,
                "supporter_name": "Supporter",
                "contribution_type": contribution_type,
            }),
            content_type="application/json",
        )
        self.assertEqual(res_init.status_code, 201)
        order_data = res_init.json()
        self.assertEqual(order_data["status"], "PENDING")

        webhook_payload = {
            "event_id": event_id,
            "event_type": "payment.captured",
            "gateway_order_id": order_data["gateway_order_id"],
            "gateway_payment_id": f"pay_{event_id}",
            "amount_paise": order_data["amount_paise"],
            "currency": "INR",
            "campaign_code": "SUDHARVA-2027",
        }
        res_wh = self._signed_webhook(webhook_payload)
        self.assertEqual(res_wh.status_code, 200)
        return order_data, res_wh.json()

    def test_01_five_rupee_verified_contribution(self):
        """₹5 verified contribution -> 1 step."""
        _, body = self._initiate_and_capture("5.00", "evt_5rs")
        self.assertEqual(body["steps_earned"], 1)
        self.assertEqual(body["remaining_paise"], 0)

    def test_02_hundred_rupee_contribution_and_before_after_workflow(self):
        """Before: 250 steps (₹1,250) -> supporter pays ₹100 verified via webhook -> After: 270 steps (₹1,350)."""
        self._initiate_and_capture("1250.00", "evt_base_1250")
        p = StepProgress.objects.get(participant=self.participant)
        self.assertEqual(p.steps_earned, 250)
        self.assertEqual(p.total_eligible_contributions, Decimal("1250.00"))

        # Initiate ₹100 pending order -> must NOT add steps before webhook verification
        res_init = self.client.post(
            "/api/gaming/contributions/initiate/",
            data=json.dumps({
                "bib_number": self.participant.bib_number,
                "amount": "100.00",
                "supporter_name": "Priya",
            }),
            content_type="application/json",
        )
        self.assertEqual(res_init.status_code, 201)
        p.refresh_from_db()
        self.assertEqual(p.steps_earned, 250)

        # Authoritative signed webhook confirms ₹100 payment
        order_data = res_init.json()
        res_wh = self._signed_webhook({
            "event_id": "evt_100_verified",
            "event_type": "payment.captured",
            "gateway_order_id": order_data["gateway_order_id"],
            "gateway_payment_id": "pay_100_verified",
            "amount_paise": 10000,
            "currency": "INR",
            "campaign_code": "SUDHARVA-2027",
        })
        self.assertEqual(res_wh.status_code, 200)
        p.refresh_from_db()
        self.assertEqual(p.steps_earned, 270)
        self.assertEqual(p.total_eligible_contributions, Decimal("1350.00"))

    def test_03_carry_forward_twelve_plus_eight_rupees(self):
        """₹12 + ₹8 verified contributions -> 4 steps cleanly via paise carry-forward."""
        _, first = self._initiate_and_capture("12.00", "evt_12rs")
        self.assertEqual(first["steps_earned"], 2)
        self.assertEqual(first["remaining_paise"], 200)  # ₹2 remainder

        _, second = self._initiate_and_capture("8.00", "evt_8rs")
        self.assertEqual(second["steps_earned"], 4)
        self.assertEqual(second["remaining_paise"], 0)

    def test_04_one_hundred_three_rupees_remainder(self):
        """₹103 verified contribution -> 20 steps and ₹3 (300 paise) remainder."""
        _, body = self._initiate_and_capture("103.00", "evt_103rs")
        self.assertEqual(body["steps_earned"], 20)
        self.assertEqual(body["remaining_paise"], 300)

    def test_05_pending_payment_generates_zero_steps(self):
        """Pending payment -> 0 steps."""
        res = self.client.post(
            "/api/gaming/contributions/initiate/",
            data=json.dumps({
                "bib_number": self.participant.bib_number,
                "amount": "500.00",
                "supporter_name": "Pending Donor",
            }),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 201)
        p = StepProgress.objects.get(participant=self.participant)
        self.assertEqual(p.steps_earned, 0)

    def test_06_failed_and_cancelled_payments_generate_zero_steps(self):
        """Failed / Cancelled payments -> 0 steps."""
        for idx, ev_type in enumerate(["payment.failed", "payment.cancelled"]):
            res_init = self.client.post(
                "/api/gaming/contributions/initiate/",
                data=json.dumps({
                    "bib_number": self.participant.bib_number,
                    "amount": "500.00",
                    "supporter_name": "Tester",
                }),
                content_type="application/json",
            )
            order = res_init.json()
            res_wh = self._signed_webhook({
                "event_id": f"evt_fail_{idx}",
                "event_type": ev_type,
                "gateway_order_id": order["gateway_order_id"],
                "currency": "INR",
                "campaign_code": "SUDHARVA-2027",
            })
            self.assertEqual(res_wh.status_code, 200)
        p = StepProgress.objects.get(participant=self.participant)
        self.assertEqual(p.steps_earned, 0)

    def test_07_registration_fee_generates_zero_steps(self):
        """Registration fee -> 0 steps even when payment is captured/verified."""
        _, body = self._initiate_and_capture("2500.00", "evt_reg_fee", contribution_type="REGISTRATION_FEE")
        self.assertEqual(body["steps_earned"], 0)
        self.assertEqual(body["eligible_net_contributions_paise"], 0)

    def test_08_duplicate_webhook_no_duplicate_credit_and_rejects_bad_signature(self):
        """Duplicate webhook must not duplicate steps; invalid signature must return 403."""
        order, first = self._initiate_and_capture("100.00", "evt_dup_1")
        self.assertEqual(first["steps_earned"], 20)

        # Replay identical webhook event_id
        res_dup = self._signed_webhook({
            "event_id": "evt_dup_1",
            "event_type": "payment.captured",
            "gateway_order_id": order["gateway_order_id"],
            "gateway_payment_id": "pay_evt_dup_1",
            "amount_paise": 10000,
            "currency": "INR",
            "campaign_code": "SUDHARVA-2027",
        })
        self.assertEqual(res_dup.status_code, 200)
        self.assertEqual(res_dup.json()["status"], "duplicate_ignored")

        # Attempt forged/invalid signature with a different event_id
        res_bad = self.client.post(
            "/api/gaming/payments/webhook/",
            data=json.dumps({
                "event_id": "evt_forged",
                "event_type": "payment.captured",
                "gateway_order_id": order["gateway_order_id"],
                "amount_paise": 10000,
                "currency": "INR",
                "campaign_code": "SUDHARVA-2027",
            }),
            content_type="application/json",
            HTTP_X_SUDHARVA_SIGNATURE="invalid-signature",
        )
        self.assertEqual(res_bad.status_code, 403)

        p = StepProgress.objects.get(participant=self.participant)
        self.assertEqual(p.steps_earned, 20)
        self.assertEqual(ContributionLedgerEntry.objects.filter(participant=self.participant).count(), 1)

    def test_09_confirmed_refund_recalculates_progress_preserving_history(self):
        """Confirmed refund recalculates steps & appends negative ledger entry without erasing credit history."""
        order, _ = self._initiate_and_capture("1000.00", "evt_paid_1000")
        p = StepProgress.objects.get(participant=self.participant)
        self.assertEqual(p.steps_earned, 200)

        # Refund ₹200 -> net ₹800 -> 160 steps
        res_refund = self._signed_webhook({
            "event_id": "evt_refund_200",
            "event_type": "refund.processed",
            "gateway_order_id": order["gateway_order_id"],
            "refund_id": "rfnd_200",
            "refund_paise": 20000,
            "currency": "INR",
            "campaign_code": "SUDHARVA-2027",
        })
        self.assertEqual(res_refund.status_code, 200)
        self.assertEqual(res_refund.json()["steps_earned"], 160)
        self.assertEqual(ContributionLedgerEntry.objects.filter(participant=self.participant).count(), 2)

    def test_10_chargeback_recalculates_progress(self):
        """Chargeback reverses eligible contribution and recalculates steps cleanly."""
        order, _ = self._initiate_and_capture("500.00", "evt_cb_base")
        p = StepProgress.objects.get(participant=self.participant)
        self.assertEqual(p.steps_earned, 100)

        res_cb = self._signed_webhook({
            "event_id": "evt_cb_lost",
            "event_type": "payment.dispute.lost",
            "gateway_order_id": order["gateway_order_id"],
            "dispute_id": "disp_1",
            "chargeback_paise": 50000,
            "currency": "INR",
            "campaign_code": "SUDHARVA-2027",
        })
        self.assertEqual(res_cb.status_code, 200)
        self.assertEqual(res_cb.json()["steps_earned"], 0)
        contrib = Contribution.objects.get(gateway_order_id=order["gateway_order_id"])
        self.assertEqual(contrib.status, "CHARGEBACK")

    def test_11_multiple_simultaneous_payments_correct_total(self):
        """Multiple sequential/atomic payments sum accurately via integer-paise ledger."""
        amounts = ["15.00", "25.00", "17.00", "43.00"]  # total ₹100 = 20 steps
        for i, amt in enumerate(amounts):
            self._initiate_and_capture(amt, f"evt_batch_{i}")

        p = StepProgress.objects.get(participant=self.participant)
        self.assertEqual(p.eligible_net_contributions_paise, 10000)
        self.assertEqual(p.steps_earned, 20)
        self.assertEqual(p.remaining_paise, 0)

    def test_12_additional_contribution_after_completion_retains_financial_amount(self):
        """Completion caps at 100.00%, while funds & earned steps beyond target continue accumulating."""
        # Category target_steps = 500 (₹2,500). Contribute ₹3,000 -> 600 steps, 100.00% completion.
        _, body = self._initiate_and_capture("3000.00", "evt_over_target")
        self.assertEqual(body["steps_earned"], 600)
        self.assertEqual(body["completion_percentage"], 100.0)
        p = StepProgress.objects.get(participant=self.participant)
        self.assertEqual(p.total_eligible_contributions, Decimal("3000.00"))
        self.assertEqual(p.completion_percentage, Decimal("100.00"))

    def test_13_invalid_robot_avatar_reassigned_deterministically(self):
        """Legacy/invalid runner_00 and Running.fbx must resolve deterministically into the 14 valid models."""
        self.assertEqual(len(VALID_AVATAR_IDS), 14)
        self.assertNotIn("runner_00", VALID_AVATAR_IDS)

        first = resolve_valid_avatar_id("runner_00", 42, "seed_42")
        second = resolve_valid_avatar_id("runner_00", 42, "seed_42")
        from_fbx = resolve_valid_avatar_id("Running.fbx", 42, "seed_42")

        self.assertEqual(first, second)
        self.assertEqual(first, from_fbx)
        self.assertIn(first, VALID_AVATAR_IDS)
        self.assertEqual(resolve_valid_avatar_id("runner_14", 99, "s"), "runner_14")

    def test_14_dashboard_overview_nearby_window_and_valid_serialization(self):
        """Dashboard overview returns up to 24 nearby peers (25 total with user) and never emits runner_00."""
        # Create 28 extra participants with higher/lower ranks + one legacy runner_00 avatar_id
        for idx in range(2, 30):
            p = Participant.objects.create(
                name=f"Runner {idx}",
                bib_number=f"SUD-2027-{idx:02d}",
                email=f"runner{idx}@test.com",
                category=self.category,
                avatar_id="runner_00" if idx == 2 else f"runner_{((idx - 1) % 14) + 1:02d}",
                avatar_seed=str(idx * 7),
            )
            StepProgress.objects.create(
                participant=p,
                steps_earned=1000 - idx * 20,
                current_rank=idx,
            )

        # Put Rahul (self.participant) at rank 14
        rahul_prog = StepProgress.objects.get(participant=self.participant)
        rahul_prog.steps_earned = 730
        rahul_prog.current_rank = 14
        rahul_prog.save()

        # Re-adjust runner 14 rank so ranks are unique
        StepProgress.objects.filter(participant__bib_number="SUD-2027-14").update(current_rank=1, steps_earned=1100)

        res = self.client.get(f"/api/gaming/dashboard/?bib={self.participant.bib_number}&ahead=12&behind=12")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        nearby = data["nearby_runners"]
        self.assertEqual(len(nearby), 24)  # 12 ahead + 12 behind (+ Rahul = 25 total visible runners)
        for entry in nearby:
            self.assertIn(entry["avatar_id"], VALID_AVATAR_IDS)
            self.assertNotEqual(entry["avatar_id"], "runner_00")
