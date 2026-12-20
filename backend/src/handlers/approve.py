"""POST /approve  {"escalation_id": "...", "approve_emergency": false}"""
import os
from datetime import datetime

from src.escalation.service import IST, apply_approval
from src.lib import store
from src.lib.http import parse_body, plain, response


def handler(event, _ctx):
    body = parse_body(event)
    table = store.escalations()
    item = table.get_item(Key={"escalation_id": body.get("escalation_id", "")}).get("Item")
    if not item:
        return response(404, {"error": "escalation not found"})
    item = plain(item)

    updated = apply_approval(
        item,
        approve_emergency=bool(body.get("approve_emergency", False)),
        now=datetime.now(IST),
        mode=os.environ.get("DELIVERY_MODE", "dry_run"),
    )
    table.put_item(Item=updated)
    return response(200, updated)