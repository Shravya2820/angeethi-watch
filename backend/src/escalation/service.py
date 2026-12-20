"""Pure escalation logic: no AWS calls. Handlers do the I/O."""
import copy
import uuid
from datetime import datetime, timedelta, timezone

from src.agent.welfare_agent import run_welfare_agent
from src.lib.cedar_client import authorize

IST = timezone(timedelta(hours=5, minutes=30))


def is_quiet_hours(now: datetime) -> bool:
    return now.hour >= 22 or now.hour < 6


def build_record(elder: dict, missed: int, cold_wave_active: bool,
                 quiet_hours: bool, now: datetime) -> dict:
    """Run the agent, gate every step through Cedar, return a PENDING record."""
    context = {
        "cold_wave_active": cold_wave_active,
        "missed_checkins": missed,
        "quiet_hours": quiet_hours,
        "coordinator_approved": False,
    }
    proposed, source = run_welfare_agent(elder["name"], elder["contacts"], context)
    steps = [{
        "role": s.role,
        "action": s.action,
        "contact": s.contact,
        "message_hi": s.message_hi,
        "allowed": s.decision.allowed,
        "policy_ids": s.decision.policy_ids,
        "explanation": s.decision.explanation,
        "delivery": "PENDING" if s.decision.allowed else "BLOCKED",
    } for s in proposed]
    return {
        "escalation_id": uuid.uuid4().hex,
        "elder_id": elder["elder_id"],
        "elder_name": elder["name"],
        "created_at": now.isoformat(),
        "status": "PENDING_APPROVAL" if any(s["allowed"] for s in steps) else "BLOCKED",
        "agent_source": source,
        "context": context,
        "steps": steps,
        "delivery_log": [],
    }


def apply_approval(record: dict, approve_emergency: bool, now: datetime,
                   mode: str = "dry_run") -> dict:
    """Coordinator approves. Each step is delivered at most once.
    A later approval with approve_emergency=True can unlock only the emergency step."""
    rec = copy.deepcopy(record)
    sent = {d["role"] for d in rec["delivery_log"]}

    for step in rec["steps"]:
        if step["role"] in sent:
            continue  # already delivered, never send twice
        if not step["allowed"] and step["role"] == "emergency" and approve_emergency:
            ctx = {**rec["context"], "coordinator_approved": True}
            d = authorize(step["action"], step["contact"], ctx)
            step.update(allowed=d.allowed, policy_ids=d.policy_ids, explanation=d.explanation)
        if step["allowed"]:
            step["delivery"] = "DRY_RUN_SENT" if mode == "dry_run" else "SENT"
            rec["delivery_log"].append({
                "role": step["role"],
                "contact_id": step["contact"]["id"],
                "message_hi": step["message_hi"],
                "mode": mode,
                "at": now.isoformat(),
            })
        else:
            step["delivery"] = "BLOCKED"

    rec["status"] = "APPROVED"
    rec["approved_at"] = now.isoformat()
    return rec