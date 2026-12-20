import json
import pytest
from src.agent.welfare_agent import parse_plan, run_welfare_agent

CONTACTS = {
    "neighbour": {"id": "anil", "role": "neighbour", "consented": True},
    "coordinator": {"id": "meena", "role": "coordinator", "consented": True},
    "emergency": {"id": "dial-112", "role": "emergency", "consented": True},
}
CTX = {"cold_wave_active": True, "missed_checkins": 1,
       "quiet_hours": False, "coordinator_approved": False}


def test_stub_agent_money_shot():
    steps, source = run_welfare_agent("Ramesh-ji", CONTACTS, CTX)
    assert source == "stub"
    assert [s.decision.allowed for s in steps] == [True, True, False]
    assert "forbid-emergency-without-approval" in steps[2].decision.policy_ids


def test_parse_plan_strips_fences_and_drops_unknown_roles():
    raw = "```json\n" + json.dumps({"steps": [
        {"role": "neighbour", "message_hi": "नमस्ते"},
        {"role": "doctor", "message_hi": "x"},          # not whitelisted
        {"role": "coordinator", "message_hi": ""},      # empty message
    ]}) + "\n```"
    assert parse_plan(raw) == [{"role": "neighbour", "message_hi": "नमस्ते"}]


def test_parse_plan_rejects_garbage():
    with pytest.raises(Exception):
        parse_plan("I think you should call someone")