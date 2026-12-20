"""GET /escalations: newest first, for the coordinator dashboard."""
from src.lib import store
from src.lib.http import response


def handler(event, _ctx):
    items = store.escalations().scan().get("Items", [])
    items.sort(key=lambda i: i["created_at"], reverse=True)
    return response(200, {"escalations": items[:20]})
