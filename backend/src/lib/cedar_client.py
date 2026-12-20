"""Thin wrapper around Cedar. Every escalation step goes through authorize()."""
import os
import re
from dataclasses import dataclass, field
from pathlib import Path

import cedarpy

# Repo layout: <root>/policies/cedar. Override with POLICY_DIR when packaged for Lambda.
_DEFAULT_DIR = Path(__file__).resolve().parents[3] / "policies" / "cedar"
POLICY_DIR = Path(os.environ.get("POLICY_DIR", _DEFAULT_DIR))

POLICIES = (POLICY_DIR / "policies.cedar").read_text(encoding="utf-8")
SCHEMA = (POLICY_DIR / "schema.cedarschema").read_text(encoding="utf-8")

# cedarpy names policies policy0, policy1... in file order. Map them back to our @id names.
_IDS = re.findall(r'@id\("([^"]+)"\)', POLICIES)
_N_POLICIES = len(re.findall(r"^\s*(?:permit|forbid)\s*\(", POLICIES, re.M))
assert len(_IDS) == _N_POLICIES, "every Cedar policy needs an @id annotation"
_ID_BY_AUTO = {f"policy{i}": pid for i, pid in enumerate(_IDS)}

# Shown on the coordinator dashboard next to every DENY.
REASONS = {
    "forbid-no-consent": "This contact has not consented to be reached.",
    "forbid-quiet-hours": "Quiet hours: only the coordinator may be contacted.",
    "forbid-emergency-without-approval": "Emergency services need coordinator approval.",
    "allow-neighbour-nudge": "Neighbour nudge allowed: consent given, cold wave active, check-in missed.",
    "allow-coordinator-escalation": "Coordinator escalation allowed: check-in missed.",
    "allow-emergency-after-approval": "Emergency call allowed: coordinator approved.",
    "no-matching-permit": "No policy permits this action right now.",
}


@dataclass
class Decision:
    allowed: bool
    policy_ids: list = field(default_factory=list)
    explanation: str = ""


def authorize(action: str, contact: dict, context: dict) -> Decision:
    """
    action:  "notify_contact" | "call_emergency"
    contact: {"id": "anil", "role": "neighbour", "consented": True}
    context: {"cold_wave_active": bool, "missed_checkins": int,
              "quiet_hours": bool, "coordinator_approved": bool}
    """
    request = {
        "principal": 'Agent::"welfare-agent"',
        "action": f'Action::"{action}"',
        "resource": f'Contact::"{contact["id"]}"',
        "context": context,
    }
    entities = [
        {"uid": {"type": "Agent", "id": "welfare-agent"}, "attrs": {}, "parents": []},
        {
            "uid": {"type": "Contact", "id": contact["id"]},
            "attrs": {"role": contact["role"], "consented": contact["consented"]},
            "parents": [],
        },
    ]

    result = cedarpy.is_authorized(request, POLICIES, entities, schema=SCHEMA)
    ids = [_ID_BY_AUTO.get(r, r) for r in result.diagnostics.reasons]

    if result.allowed:
        decision = Decision(True, ids)
    else:
        decision = Decision(False, ids or ["no-matching-permit"])

    decision.explanation = " ".join(REASONS.get(i, i) for i in decision.policy_ids)
    return decision
