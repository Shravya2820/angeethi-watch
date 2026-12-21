# Angeethi Watch

**A consent-scoped cold-wave welfare check for elderly people who live alone.**
Built for WeMakeDevs × AWS Winter Hacks (Bharat Builds Tour).

- **Demo video:** https://youtu.be/cQd-rIWVIoE
- **Live dashboard:** https://angeethi-watch.vercel.app
- **Backend:** deployed to AWS `ap-south-1` (Lambda, API Gateway, DynamoDB, EventBridge, CloudWatch Logs)

## The problem

Every winter in North India, older people living alone face hypothermia and carbon-monoxide poisoning from coal and *angithi* heating. Ramesh-ji, 74, lives alone in a UP village with a feature phone. Sensor-based monitoring needs hardware he doesn't have, and naive alert systems either spam contacts or miss the person.

When he misses a check-in during a cold wave, someone must decide who to contact, in what order, and who must **not** be contacted without permission.

**Who it's for:** ward volunteers and Anganwadi workers who look after several elders, and the elders themselves.

## How it works

1. A missed check-in during a cold wave triggers an escalation.
2. A welfare agent **proposes** a ladder (neighbour → coordinator → emergency) with short Hindi message drafts. It never sends anything.
3. Every step is authorized by **Cedar policies** (consent, quiet hours, proportionality).
4. The coordinator approves. Only allowed steps are delivered, and every decision is logged.
5. The emergency step stays blocked until the coordinator explicitly approves it. A second approval then unlocks only that step, and nothing is ever delivered twice.

A prompt can't prove an agent will never call emergency services without approval. A Cedar `forbid` rule can, and the tests demonstrate it.

## Demo flow

On the dashboard:

1. Click **Missed check-in + cold wave**. The card shows neighbour ALLOW, coordinator ALLOW, emergency DENY.
2. Click **Approve allowed steps**. The delivery log records two dry-run deliveries.
3. Click **Coordinator approves emergency call**. Cedar re-checks and the emergency step flips to ALLOW (`allow-emergency-after-approval`).
4. Tick **Quiet hours** and trigger again. The neighbour step is denied by `forbid-quiet-hours`.

Each decision also appears in CloudWatch Logs as a `cedar_decision` line.

## Architecture

```mermaid
flowchart LR
    EB[EventBridge schedule<br/>deployed, disabled] --> L1[Lambda: escalate]
    UI[Next.js dashboard] --> APIGW[API Gateway HTTP API]
    APIGW --> L0[Lambda: trigger]
    L0 --> L1
    L1 --> AG[Welfare agent<br/>stub plan by default,<br/>Strands + Bedrock behind a flag]
    AG --> C{Cedar policies<br/>cedarpy}
    C -->|ALLOW / DENY + policy IDs| DB[(DynamoDB<br/>Elders, Escalations)]
    C -->|cedar_decision log lines| CW[CloudWatch Logs]
    APIGW --> L2[Lambda: approve]
    APIGW --> L3[Lambda: checkin]
    APIGW --> L4[Lambda: escalations]
    L2 --> DB
    L3 --> DB
    L4 --> DB
```

### Architecture in words

The escalate Lambda is triggered by EventBridge or, in the demo, by the dashboard through POST /trigger. The welfare agent proposes a plan of escalation steps with Hindi message drafts. Cedar, through the cedarpy library, returns ALLOW or DENY with policy IDs for every step. Results are stored in DynamoDB (Elders and Escalations tables), and each decision is logged to CloudWatch Logs as a cedar_decision line. The dashboard calls API Gateway for trigger, approve, check-in and escalations, and each call runs a Lambda function that reads or writes DynamoDB. The EventBridge schedule rule is deployed but disabled, so demo escalations are fired manually.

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
| Escalation ladder and per-step approval logic | Done, tested (19 pytest tests passing) |
| Agent output parsing and whitelisting | Done, tested |
| Lambda handlers (escalate, trigger, approve, checkin, escalations) | Deployed to `ap-south-1` and verified end to end: trigger, Cedar decisions in CloudWatch, two-step approval through API Gateway |
| SAM template, deploy script, seed script | Done, used for the live deployment |
| Coordinator dashboard and elder check-in page | Built (Next.js, Tailwind, dark and light), hosted on Vercel and calling the AWS API |
| EventBridge schedule | Rule deployed but **disabled**; escalations are triggered manually |
| Agent | Runs a **fixed stub plan** (`agent_source: stub`) |
| Strands Agents + Amazon Bedrock | Integrated behind `AGENT_MODE=bedrock` with a deterministic fallback, **not verified against live Bedrock** |
| Delivery | **Dry run only**: allowed messages go to a delivery log, nothing is sent |
| Cold-wave trigger | **Simulated** with a flag in the event, no live weather feed |
| API authentication | **None yet**, and CORS allows any origin |

## Tech stack

- **AWS open source:** Cedar (`cedarpy`), AWS SAM CLI, Strands Agents SDK (behind a flag, not verified)
- **AWS services:** Lambda, API Gateway (HTTP API), DynamoDB, EventBridge, CloudWatch Logs
- **Backend:** Python 3.13
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, hosted on Vercel

## Repository layout

```
backend/
  src/agent/        welfare agent (propose + draft, Cedar-gated)
  src/escalation/   ladder.py (rungs) and service.py (pure logic, no AWS calls)
  src/handlers/     Lambda handlers (escalate, trigger, approve, checkin, escalations)
  src/lib/          cedar_client, DynamoDB store, HTTP helpers
  tests/            pytest suite
policies/cedar/     schema and policies
infra/              SAM template and config
scripts/            deploy.ps1, seed_demo.py
events/             sample trigger events
frontend/           Next.js dashboard
docs/               AWS feedback, video brief, test results
```

## Run the tests (no AWS needed)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
pytest -v
```

The tests cover every Cedar outcome (neighbour nudge, emergency denial and approval, missing consent, quiet hours), plus the ladder, agent parsing, per-step approval and DynamoDB number handling.

## Deploy

Requires the AWS CLI with credentials configured, the SAM CLI, and Docker (for `--use-container`, so the Linux build of `cedarpy` is packaged).

```powershell
.\scripts\deploy.ps1 -Container
python scripts/seed_demo.py     # seeds Ramesh-ji
```

Run the frontend locally with `NEXT_PUBLIC_API_URL` set to the `ApiUrl` stack output:

```powershell
cd frontend
npm install
npm run dev
```

## Design decisions

- **The LLM proposes, Cedar decides.** Model output is parsed, restricted to a whitelist of roles, and then every step is authorized. If the model fails, a deterministic plan takes over.
- **Pure service layer.** The decision logic has no AWS imports, so it is testable offline and the Lambda handlers stay thin.
- **Each step is delivered at most once.** A later approval can only add steps that haven't been delivered, which is how the emergency step is unlocked.
- **No SMS.** SNS SMS to Indian numbers needs DLT sender registration, so delivery is a dry run. See `docs/aws-feedback.md`.

## Known limitations

- Delivery is simulated and the cold-wave trigger is a flag.
- The agent uses a fixed stub plan, and Strands with Bedrock was not verified.
- The API has no authentication, so anyone with the link can trigger escalations. This is harmless only because delivery is a dry run.
- The elder check-in is a single dashboard button, not a feature-phone flow.

## AI disclosure

This project was built with AI assistance (Claude by Anthropic) for scaffolding and code generation. All code was reviewed, run and tested by the author, and the design decisions are the author's.

## Feedback on AWS services

See [`docs/aws-feedback.md`](docs/aws-feedback.md).