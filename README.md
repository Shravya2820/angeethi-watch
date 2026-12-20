# Angeethi Watch

**A consent-scoped cold-wave welfare check for elderly people who live alone.**
Built for WeMakeDevs × AWS Winter Hacks (Bharat Builds Tour).

## The problem

Every winter in North India, older people living alone face hypothermia and carbon-monoxide poisoning from coal and *angithi* heating. Ramesh-ji, 74, lives alone in a UP village with a feature phone. Sensor-based monitoring needs hardware he doesn't have, and naive alert systems either spam contacts or miss the person.

When he misses a check-in during a cold wave, someone must decide who to contact, in what order, and who must **not** be contacted without permission.

**Who it's for:** ward volunteers and Anganwadi workers who look after several elders, and the elders themselves.

## How it works

1. A missed check-in during a cold wave triggers an escalation.
2. A welfare agent **proposes** a ladder (neighbour → coordinator → emergency) with short Hindi message drafts. It never sends anything.
3. Every step is authorized by **Cedar policies** (consent, quiet hours, proportionality).
4. The coordinator approves. Only allowed steps are delivered, and every decision is logged.

A prompt can't prove an agent will never call emergency services without approval. A Cedar `forbid` rule can, and the tests demonstrate it.

## Architecture

```mermaid
flowchart LR
    EB[EventBridge schedule<br/>or manual event] --> L1[Lambda: escalate]
    L1 --> AG[Welfare agent<br/>stub plan by default,<br/>Strands + Bedrock behind a flag]
    AG --> C{Cedar policies<br/>cedarpy}
    C -->|ALLOW / DENY + policy IDs| DB[(DynamoDB<br/>Elders, Escalations)]
    C -->|cedar_decision log lines| CW[CloudWatch Logs]
    APIGW[API Gateway HTTP API] --> L2[Lambda: approve]
    APIGW --> L3[Lambda: checkin]
    APIGW --> L4[Lambda: escalations]
    L2 --> DB
    L3 --> DB
    L4 --> DB
    UI[Next.js dashboard] --> APIGW
```

### Architecture in words

EventBridge, or a manual event, triggers the escalate Lambda. The welfare agent proposes a plan of escalation steps with Hindi message drafts. Cedar, through the cedarpy library, returns ALLOW or DENY with policy IDs for every step. The results are stored in DynamoDB in the Elders and Escalations tables, and each decision is logged to CloudWatch Logs as a cedar_decision line. The coordinator dashboard calls API Gateway for approve, check-in and escalations, and each of those calls runs a Lambda function that reads or writes DynamoDB.

## Cedar policies

All policies live in `policies/cedar/policies.cedar`. `forbid` always overrides `permit`.

| Policy `@id` | Effect |
|---|---|
| `allow-neighbour-nudge` | Notify the neighbour if a cold wave is active and a check-in was missed |
| `allow-coordinator-escalation` | Notify the coordinator after a missed check-in |
| `allow-emergency-after-approval` | Emergency call allowed only once the coordinator has approved |
| `forbid-no-consent` | Blocks any contact who hasn't consented |
| `forbid-quiet-hours` | Blocks non-coordinator contact during quiet hours |
| `forbid-emergency-without-approval` | Blocks the emergency call without coordinator approval |

## Project status (honest)

| Component | Status |
|---|---|
| Cedar schema and six policies | Done, tested |
| Escalation ladder and approval logic (idempotent) | Done, tested |
| Agent output parsing and whitelisting | Done, tested |
| Lambda handlers (escalate, approve, checkin, escalations) | Written, unit-tested through the service layer |
| SAM template, deploy script, seed script | Written |
| Delivery | **Dry run only**: allowed messages go to a delivery log, nothing is sent |
| Cold-wave trigger | **Simulated** with a flag in the event, no live weather feed |
| Strands Agents + Amazon Bedrock | Integrated behind `AGENT_MODE=bedrock` with a deterministic fallback, **not verified against live Bedrock**; default is the stub plan |
| Coordinator dashboard and elder check-in page | Next.js and Tailwind frontend scaffolded. The demo is driven through the API and the CloudWatch logs. |
| API authentication | None yet |

## Tech stack

- **AWS open source:** Cedar (`cedarpy`), AWS SAM CLI, Strands Agents SDK (behind a flag)
- **AWS services:** Lambda, API Gateway (HTTP API), DynamoDB, EventBridge, CloudWatch Logs
- **Backend:** Python 3.13
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS

## Repository layout

```
backend/
  src/agent/        welfare agent (propose + draft, Cedar-gated)
  src/escalation/   ladder.py (rungs) and service.py (pure logic, no AWS calls)
  src/handlers/     Lambda handlers
  src/lib/          cedar_client, DynamoDB store, HTTP helpers
  tests/            pytest suite
policies/cedar/     schema and policies
infra/              SAM template and config
scripts/            deploy.ps1, seed_demo.py
events/             sample trigger events
frontend/           Next.js dashboard
docs/               architecture, demo script, AWS feedback
```

## Run the tests (no AWS needed)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
pytest -v
```

The tests cover every Cedar outcome, including the neighbour nudge, the emergency denial and approval, missing consent and quiet hours, plus the ladder, agent parsing and approval idempotency.

## Deploy

Requires the AWS CLI with credentials configured and the SAM CLI.

```powershell
.\scripts\deploy.ps1            # add -Container if Docker is running
python scripts/seed_demo.py     # seeds Ramesh-ji
aws lambda invoke --function-name <EscalateFunction> --cli-binary-format raw-in-base64-out `
  --payload file://events/missed_checkin.json out.json --region ap-south-1
```

Each Cedar decision is logged as a `cedar_decision` line in CloudWatch (ALLOW or DENY plus policy IDs).

## Design decisions

- **The LLM proposes, Cedar decides.** Model output is parsed, restricted to a whitelist of roles, and then every step is authorized. If the model fails, a deterministic plan takes over.
- **Pure service layer.** The decision logic has no AWS imports, so it is testable offline and the Lambda handlers stay thin.
- **No SMS.** SNS SMS to Indian numbers needs DLT sender registration, so delivery is a dry run for now. See `docs/aws-feedback.md`.

## Known limitations

- Delivery is simulated and the weather trigger is a flag.
- The API has no authentication yet.
- A second approval can't add the emergency step to an already approved escalation, by design of the idempotency guard.

## AI disclosure

This project was built with AI assistance (Claude by Anthropic) for scaffolding and code generation. All code was reviewed, run and tested by the author, and the design decisions are the author's.

## Feedback on AWS services

See [`docs/aws-feedback.md`](docs/aws-feedback.md).