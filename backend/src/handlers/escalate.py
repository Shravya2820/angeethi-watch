"""Triggered by EventBridge (daily check or cold-wave alert) or a manual invoke."""
import json
from datetime import datetime

from src.escalation.service import IST, build_record, is_quiet_hours
from src.lib import store


def _target_elders(event: dict, now: datetime) -> list:
    table = store.elders()
    if event.get("elder_id"):
        item = table.get_item(Key={"elder_id": event["elder_id"]}).get("Item")
        return [item] if item else []
    today = now.date().isoformat()
    return [e for e in table.scan()["Items"] if e.get("last_checkin", "")[:10] < today]


def handler(event, _ctx):
    now = datetime.now(IST)
    cold = bool(event.get("cold_wave_active", True))
    # "quiet_hours" in the event overrides the clock, so the demo works at night.
    quiet = event.get("quiet_hours", is_quiet_hours(now))
    created = []

    for elder in _target_elders(event, now):
        missed = int(elder.get("missed_checkins", 0)) + 1
        record = build_record(elder, missed, cold, quiet, now)
        store.escalations().put_item(Item=record)
        store.elders().update_item(
            Key={"elder_id": elder["elder_id"]},
            UpdateExpression="SET missed_checkins = :m",
            ExpressionAttributeValues={":m": missed},
        )
        for s in record["steps"]:  # one structured log line per Cedar decision
            print(json.dumps({
                "event": "cedar_decision",
                "escalation_id": record["escalation_id"],
                "role": s["role"],
                "decision": "ALLOW" if s["allowed"] else "DENY",
                "policies": s["policy_ids"],
                "agent_source": record["agent_source"],
            }))
        created.append(record["escalation_id"])

    return {"created": created}