# API Documentation — MyMark Conversation Intelligence

All `/api/ci/*` routes are served identically via Express (`server.ts`) and Netlify Functions (`netlify/functions/api.ts`) through `server/ciHandlers.ts`.

## Authentication
- **Standard API routes:** Require `Authorization: Bearer <Firebase ID Token>` (cryptographically verified with RSA-SHA256 against Google public x509 certs, `aud === company-shade-883b3`, `email_verified === true`) plus tenant membership & RBAC permission checks.
- **Sandbox Preview Mode:** Permitted **strictly** for `tenant_mymark_sandbox` via `X-MyMark-Sandbox-Preview: true`. Requests targeting any other tenant ID return `403 SANDBOX_TENANT_ONLY`.
- **Inbound Webhooks (`/api/ci/webhooks/:provider`):** Authenticated via `X-MyMark-Signature` (HMAC-SHA256 over `${timestamp}.${rawBody}`, verified with `crypto.timingSafeEqual`) and `X-MyMark-Timestamp` (Unix seconds within a 5-minute window + replay cache).

## Endpoints

| Method | Path | Permission / Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service status & version (`1.0.0-ci-mvp`), never exposes secrets. |
| `GET` | `/api/ci/workspace` | `view_intelligence` | Returns tenant config, interactions, policies, connectors, Sandbox CRM/ERP records, Customer Pulse, QA benchmarks/runs, and audit logs. |
| `POST` | `/api/ci/interactions/ingest` | `ingest_interaction` | Idempotently ingests completed interaction segments or raw speaker-labelled transcript and optionally runs intelligence pipeline. |
| `POST` | `/api/ci/webhooks/:provider` | HMAC-SHA256 + Replay Guard | Signed external AI caller / telephony post-call webhook ingestion with idempotent deduplication. |
| `POST` | `/api/ci/interactions/:id/analyze` | `view_intelligence` | Re-runs CRM/ERP correlation, approved policy evaluation, 7-layer intelligence, and routing. |
| `POST` | `/api/ci/actions/:id/approve` | `approve_actions` | Records human approval for a Tier 3 approval-required action. |
| `POST` | `/api/ci/actions/:id/reject` | `approve_actions` | Rejects a proposed action with reason and audit entry. |
| `POST` | `/api/ci/actions/:id/execute` | `execute_sandbox_actions` | Executes approved action in Sandbox CRM returning confirmed `externalRecordId` (`SBX-CASE-*`). Hard-blocks Tier 4 Restricted actions with `403 RESTRICTED_ACTION_PROHIBITED`. |
| `POST` | `/api/ci/policies` | `manage_policies` | Creates a new versioned policy document (defaults to `draft`). |
| `POST` | `/api/ci/policies/:id/status` | `approve_policies` | Updates policy approval lifecycle (`draft`, `approved`, `superseded`, `expired`). |
| `POST` | `/api/ci/connectors/:id/health` | `manage_connectors` | Executes connector health check and logs sync result. |
| `GET` | `/api/ci/pulse` | `view_intelligence` | Returns cohort-qualified Customer Pulse report with explicit denominator and limitations. |
| `POST` | `/api/ci/evaluate` | `view_intelligence` | Runs a post-interaction QA benchmark (marked `automated_system_test` + `pending_human_review`). |
| `POST` | `/api/ci/demo/telugu-support-scenario` | `ingest_interaction` | Runs the Part 11 Telugu-English personal-loan application-support demonstration scenario. |
| `POST` | `/api/ci/tenant/config` | `manage_tenant` | Updates tenant `minCohortSize` and `retentionDays` with audit logging. |
