# Feedback on AWS services

## What didn't work well

- **Cedar and cedarpy: policy IDs are lost.** Diagnostics return `policy0`, `policy5` and so on instead of my `@id` annotations. My first test run failed on this even though every ALLOW/DENY decision was correct. I wrote a mapping layer and a startup assertion that every policy has an `@id`. Returning annotations in the diagnostics would remove that work.
- **Cedar gives no human-readable reason.** It says which policies decided, not why in words. I kept a separate policy-ID-to-message table for the dashboard. A standard reason annotation in the response would help anyone building approval UIs for agents.
- **Few small end-to-end Cedar examples for Python.** Getting the schema, entity attributes and typed context to agree took trial and error. A short agent-guardrail example would help.
- **Amazon SNS SMS and India.** SMS to Indian numbers needs DLT entity and sender registration, which isn't feasible in a hackathon window, so delivery is a dry-run log. Clearer upfront documentation and a sandbox path would matter for welfare use cases.
- **Native wheels with SAM on Windows.** Building a function that depends on a compiled package like cedarpy from Windows risks packaging a Windows wheel that fails on Lambda, which pushes you towards `sam build --use-container`. I identified this risk but did not verify it end to end.
- **Strands Agents on Lambda.** I couldn't verify packaging size or layer setup in the time available, so it stays behind a feature flag with a deterministic fallback. Deployment guidance for Strands on Lambda would have helped.

## What worked well

- **Cedar is the right tool for agent safety.** It puts deterministic, testable guardrails around a non-deterministic model. `forbid` overriding `permit` maps directly onto "no emergency call without coordinator approval", and tests prove it. It runs offline, so authorization needs no network call.
- **Cedar's schema and context model.** Consent as an entity attribute, and quiet hours and approval state as request context, kept the rules short enough for non-engineers to read.
- **AWS SAM.** One template describes the tables, functions, HTTP API and schedule, and policy shortcuts like `DynamoDBCrudPolicy` give least-privilege IAM per function.
- **DynamoDB on-demand.** It suits a bursty, tiny workload, and a whole escalation fits naturally in one item.
- **Lambda with EventBridge.** The "missed check-in triggers an agent" flow maps cleanly onto an event-driven design.
- **CloudWatch Logs.** Structured `cedar_decision` lines give an audit trail without extra infrastructure.