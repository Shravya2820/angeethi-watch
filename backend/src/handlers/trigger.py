"""POST /trigger  {"elder_id": "ramesh", "quiet_hours": false}  (demo trigger for the dashboard)"""
from src.handlers import escalate
from src.lib.http import parse_body, response


def handler(event, ctx):
    body = parse_body(event)
    payload = {
        "elder_id": body.get("elder_id", "ramesh"),
        "cold_wave_active": bool(body.get("cold_wave_active", True)),
        "quiet_hours": bool(body.get("quiet_hours", False)),
    }
    return response(200, escalate.handler(payload, ctx))