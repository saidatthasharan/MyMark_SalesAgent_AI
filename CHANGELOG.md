# Changelog

## [1.0.0-ci-mvp] — Phase 2 Vertical Slice (`feat/conversation-intelligence-mvp`)
### Architecture & Product Reset
- Transformed **MyMark Sales Agent AI** into **MyMark Conversation Intelligence** (Enterprise Post-Interaction Intelligence, Evidence & Workflow Orchestration).
- Retired live conversational chatbot as the primary experience and introduced the 9-module post-interaction workspace.

### Added
- **Security & Auth:** Cryptographic RS256 Firebase ID token verification (`server/auth.ts`), multi-tenant RBAC matrix, HMAC-SHA256 webhook signature & replay verification, PII/credential redaction, and prompt-injection isolation (`server/security.ts`).
- **Post-Interaction Pipeline:** Idempotent ingestion (`server/ingestion.ts`), MMI v2 segment-level multilingual transcript analyzer preserving original evidence (`server/mmi.ts`), approved-only/effective-date Policy Engine with conflict & missing-policy detection (`server/policyEngine.ts`), clearly labeled **MyMark Sandbox CRM & ERP** connector with strict verified-ID correlation and ambiguous name-only triage (`server/connectors/sandboxCrmErp.ts`), 7-layer Intelligence Engine with citation verification gate (`server/intelligenceEngine.ts`), and 4-tier Action Governance Engine (`server/actionEngine.ts`).
- **Customer Pulse & QA:** Cohort-threshold Customer Pulse aggregation (`minCohortSize` suppression/qualification) and post-interaction QA benchmarks separating automated tests from human review (`server/ciStore.ts`).
- **API Parity:** Shared `/api/ci/*` dispatcher (`server/ciHandlers.ts`) wired identically into `server.ts` and `netlify/functions/api.ts`.
- **Local Rules & Emulator Config:** Added multi-tenant Conversation Intelligence rules to `firestore.rules` (local branch only, not deployed) plus `firebase.json` and `firestore.indexes.json`.
- **Automated Integration Tests:** Added `tests/ci-security-auth.test.ts`, `tests/ci-vertical-slice.test.ts`, and `tests/ci-policy-conflicts.test.ts`.

## [0.9.0] — Baseline (`origin/main` @ `d9f3113`)
- Initial MyMark Sales Agent AI with MMI v1, Evaluation Lab, and owner-isolated Firestore rules.
