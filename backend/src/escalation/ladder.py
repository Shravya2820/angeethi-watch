"""Escalation ladder: a deterministic state machine.
The agent proposes; Cedar decides. Nothing is sent here (dry run)."""
from dataclasses import dataclass

from src.lib.cedar_client import Decision, authorize

# Ordered rungs: (Cedar action, contact role)
LADDER = [
    ("notify_contact", "neighbour"),
    ("notify_contact", "coordinator"),
    ("call_emergency", "emergency"),
]


@dataclass
class StepResult:
    rung: int
    action: str
    contact: dict
    decision: Decision


def evaluate_ladder(contacts: dict, context: dict) -> list:
    """contacts: {"neighbour": {...}, "coordinator": {...}, "emergency": {...}}
    Returns one StepResult per rung, each already checked by Cedar."""
    results = []
    for i, (action, role) in enumerate(LADDER, start=1):
        contact = contacts.get(role)
        if contact is None:
            continue
        results.append(StepResult(i, action, contact, authorize(action, contact, context)))
    return results