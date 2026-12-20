"""Welfare agent: proposes an escalation plan and drafts Hindi messages.
The LLM never sends anything. Every proposed step is gated by Cedar."""
import json
import os
import re
from dataclasses import dataclass

from src.escalation.ladder import LADDER
from src.lib.cedar_client import Decision, authorize

ACTION_BY_ROLE = {role: action for action, role in LADDER}
ALLOWED_ROLES = set(ACTION_BY_ROLE)
MAX_STEPS = 3

SYSTEM_PROMPT = """You are a welfare-check assistant for elderly people living alone during a cold wave in India.
Propose an escalation plan after a missed check-in. Allowed roles: neighbour, coordinator, emergency.
Write each message in short, polite Hindi. Give no medical advice.
Return ONLY JSON: {"steps":[{"role":"neighbour","message_hi":"..."}]}"""

# Deterministic fallback and default stub plan. It deliberately includes the
# emergency rung, so the Cedar DENY is visible in the demo.
STUB_PLAN = [
    {"role": "neighbour", "message_hi": "नमस्ते अनिल जी, रमेश जी ने आज सुबह चेक-इन नहीं किया है। शीत लहर चल रही है। कृपया उन्हें एक बार देख आइए।"},
    {"role": "coordinator", "message_hi": "रमेश जी का आज का चेक-इन छूट गया है और शीत लहर सक्रिय है। पड़ोसी को सूचित किया गया है। कृपया स्थिति देखें।"},
    {"role": "emergency", "message_hi": "रमेश जी (उम्र 74) अकेले रहते हैं और शीत लहर में उनका चेक-इन छूटा है। कृपया सहायता भेजें।"},
]


@dataclass
class ProposedStep:
    role: str
    action: str
    contact: dict
    message_hi: str
    decision: Decision


def parse_plan(text: str) -> list:
    """Parse model output defensively. Raises ValueError if unusable."""
    text = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.M).strip()
    steps = json.loads(text)["steps"]
    clean = []
    for s in steps[:MAX_STEPS]:
        role = s.get("role")
        msg = str(s.get("message_hi", "")).strip()
        if role in ALLOWED_ROLES and msg:  # drop anything off-whitelist
            clean.append({"role": role, "message_hi": msg})
    if not clean:
        raise ValueError("empty plan")
    return clean


def _bedrock_plan(elder: str, context: dict) -> list:
    from strands import Agent
    from strands.models import BedrockModel

    model = BedrockModel(
        model_id=os.environ["BEDROCK_MODEL_ID"],
        region_name=os.environ.get("AWS_REGION", "ap-south-1"),
        max_tokens=400,   # hard cap on cost
        temperature=0.2,
    )
    agent = Agent(model=model, system_prompt=SYSTEM_PROMPT)
    result = agent(f"Elder: {elder}. Situation: {json.dumps(context)}")
    return parse_plan(str(result))


def propose_plan(elder: str, context: dict):
    """Returns (plan, source) where source is 'stub', 'bedrock' or 'fallback'."""
    if os.environ.get("AGENT_MODE", "stub") != "bedrock":
        return STUB_PLAN, "stub"
    try:
        return _bedrock_plan(elder, context), "bedrock"
    except Exception as exc:  # any failure: fall back, never break the flow
        print(f"[welfare_agent] bedrock failed, using fallback: {exc}")
        return STUB_PLAN, "fallback"


def run_welfare_agent(elder: str, contacts: dict, context: dict):
    """Propose a plan, then gate every step through Cedar. Dry run: nothing is sent."""
    plan, source = propose_plan(elder, context)
    steps = []
    for item in plan:
        contact = contacts.get(item["role"])
        if contact is None:
            continue
        action = ACTION_BY_ROLE[item["role"]]
        steps.append(ProposedStep(item["role"], action, contact, item["message_hi"],
                                  authorize(action, contact, context)))
    return steps, source