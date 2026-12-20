import pytest
from src.lib.cedar_client import authorize

NEIGHBOUR = {"id": "anil", "role": "neighbour", "consented": True}
COORDINATOR = {"id": "meena", "role": "coordinator", "consented": True}
EMERGENCY = {"id": "dial-112", "role": "emergency", "consented": True}


def ctx(**overrides):
    base = {
        "cold_wave_active": True,
        "missed_checkins": 1,
        "quiet_hours": False,
        "coordinator_approved": False,
    }
    base.update(overrides)
    return base


CASES = [
    # (name, action, contact, context, expect_allowed, expected_policy_id)
    ("neighbour nudge", "notify_contact", NEIGHBOUR, ctx(), True, "allow-neighbour-nudge"),
    ("emergency without approval", "call_emergency", EMERGENCY, ctx(), False, "forbid-emergency-without-approval"),
    ("emergency with approval", "call_emergency", EMERGENCY, ctx(coordinator_approved=True), True, "allow-emergency-after-approval"),
    ("no consent", "notify_contact", {**NEIGHBOUR, "consented": False}, ctx(), False, "forbid-no-consent"),
    ("neighbour in quiet hours", "notify_contact", NEIGHBOUR, ctx(quiet_hours=True), False, "forbid-quiet-hours"),
    ("coordinator in quiet hours", "notify_contact", COORDINATOR, ctx(quiet_hours=True), True, "allow-coordinator-escalation"),
    ("nothing missed yet", "notify_contact", NEIGHBOUR, ctx(missed_checkins=0), False, "no-matching-permit"),
]


@pytest.mark.parametrize("name,action,contact,context,allowed,policy_id", CASES, ids=[c[0] for c in CASES])
def test_policy(name, action, contact, context, allowed, policy_id):
    d = authorize(action, contact, context)
    print(name, "->", d.allowed, d.policy_ids)
    assert d.allowed is allowed
    assert policy_id in d.policy_ids
