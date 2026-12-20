from datetime import datetime

from src.escalation.service import IST, apply_approval, build_record

NOW = datetime(2026, 12, 21, 9, 0, tzinfo=IST)
ELDER = {
    "elder_id": "ramesh", "name": "Ramesh-ji",
    "contacts": {
        "neighbour": {"id": "anil", "role": "neighbour", "consented": True},
        "coordinator": {"id": "meena", "role": "coordinator", "consented": True},
        "emergency": {"id": "dial-112", "role": "emergency", "consented": True},
    },
}


def make():
    return build_record(ELDER, missed=1, cold_wave_active=True, quiet_hours=False, now=NOW)


def test_build_record_money_shot():
    rec = make()
    assert rec["status"] == "PENDING_APPROVAL"
    assert [s["allowed"] for s in rec["steps"]] == [True, True, False]
    assert rec["steps"][2]["delivery"] == "BLOCKED"


def test_approval_delivers_allowed_and_keeps_emergency_blocked():
    rec = apply_approval(make(), approve_emergency=False, now=NOW)
    assert [d["role"] for d in rec["delivery_log"]] == ["neighbour", "coordinator"]
    assert rec["steps"][2]["delivery"] == "BLOCKED"


def test_coordinator_approval_unlocks_emergency_via_cedar():
    rec = apply_approval(make(), approve_emergency=True, now=NOW)
    assert len(rec["delivery_log"]) == 3
    assert "allow-emergency-after-approval" in rec["steps"][2]["policy_ids"]


def test_approval_is_idempotent():
    once = apply_approval(make(), approve_emergency=False, now=NOW)
    twice = apply_approval(once, approve_emergency=True, now=NOW)
    assert twice == once  # a second approval must not send anything new