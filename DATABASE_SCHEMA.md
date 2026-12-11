# MyMark Customer Intelligence — Relational Data Model & PostgreSQL Migration Blueprint

MyMark Customer Intelligence uses a normalized, multi-tenant, industry-agnostic data model designed for clean PostgreSQL deployment. In the Demo Workspace preview runtime, state is persisted locally to `.mymark-mci-data.json` with atomic writes and instant Demo Workspace reset.

## Normalized Entities

| Entity | Primary Key | Foreign Keys / Relationships | Purpose |
| :--- | :--- | :--- | :--- |
| `organizations` | `id` | — | Multi-tenant root record, primary industry, terminology config |
| `organization_configs` | `id` | `organization_id` | Segments, interaction/issue categories, health weights, thresholds, notifications, RBAC |
| `users` | `id` | `organization_id` | Team members, owners, roles, departments |
| `accounts` | `id` | `organization_id`, `owner_id` | Domain-agnostic customer records across any industry |
| `contacts` | `id` | `organization_id`, `account_id` | Stakeholder directory with influence classification |
| `interactions` | `id` | `organization_id`, `account_id`, `owner_id` | Raw transcripts, emails, chats, notes, channel metadata |
| `interaction_analyses` | `interaction_id` | `interaction_id` | Structured 17-dimension AI analysis, engine provenance, human review metadata |
| `insight_evidence` | `id` | `interaction_id` | Verbatim quotes tagged as `explicitly_stated`, `ai_inferred`, or `needs_human_verification` |
| `issues` | `id` | `organization_id`, `account_id`, `owner_id` | Tracked issues, severity, SLA target, root cause, resolution notes, linked interactions |
| `issue_timeline_events` | `id` | `issue_id` | Chronological status transition and resolution activity log |
| `commitments` | `id` | `organization_id`, `account_id`, `source_interaction_id` | Internal and customer promises, due dates, evidence quotes, completion verification |
| `health_snapshots` | `account_id` | `account_id` | Explainable 0–100 score, 6 weighted factor contributions, observed risk signals |
| `audit_logs` | `id` | `organization_id` | Immutable governance log of analyses, approvals, edits, and configuration updates |

## Migrating to Managed PostgreSQL

1. Provision PostgreSQL (Cloud SQL, RDS, or Supabase) and create tables matching `/src/types/mci.ts`.
2. Replace `MciStore` persistence methods (`loadInitialState` / `save`) in `/server/mciStore.ts` with parameterized SQL queries (`pg` or Drizzle ORM) scoped by `organization_id`.
3. Keep `/server/mciHealthEngine.ts` and `/server/mciAnalyzer.ts` unchanged—both are pure TypeScript modules independent of storage transport.
