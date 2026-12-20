from src.escalation.ladder import evaluate_ladder

CONTACTS = {
    "neighbour": {"id": "anil", "role": "neighbour", "consented": True},
    "coordinator": {"id": "meena", "role": "coordinator", "consented": True},
    "emergency": {"id": "dial-112", "role": "emergency", "consented": True},
}


def ctx(**o):
    base = {"cold_wave_active": True, "missed_checkins": 1,
            "quiet_hours": False, "coordinator_approved": False}
    base.update(o)
    return base


def allowed(results):
    return [r.decision.allowed for r in results]


def test_money_shot_neighbour_and_coordinator_allowed_emergency_denied():
    assert allowed(evaluate_ladder(CONTACTS, ctx())) == [True, True, False]


def test_coordinator_approval_unlocks_emergency():
    assert allowed(evaluate_ladder(CONTACTS, ctx(coordinator_approved=True))) == [True, True, True]


def test_unconsented_neighbour_is_blocked():
    contacts = {**CONTACTS, "neighbour": {**CONTACTS["neighbour"], "consented": False}}
    assert allowed(evaluate_ladder(contacts, ctx())) == [False, True, False]