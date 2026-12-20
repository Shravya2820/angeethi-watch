"""POST /checkin  {"elder_id": "ramesh"}  (the elder taps one button)"""
from datetime import datetime

from src.escalation.service import IST
from src.lib import store
from src.lib.http import parse_body, response


def handler(event, _ctx):
    elder_id = parse_body(event).get("elder_id")
    if not elder_id:
        return response(400, {"error": "elder_id required"})
    store.elders().update_item(
        Key={"elder_id": elder_id},
        UpdateExpression="SET last_checkin = :t, missed_checkins = :z",
        ExpressionAttributeValues={":t": datetime.now(IST).isoformat(), ":z": 0},
    )
    return response(200, {"ok": True, "elder_id": elder_id})