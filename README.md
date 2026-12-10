# MyMark Conversation Intelligence

**Category:** Enterprise Post-Interaction Intelligence, Evidence & Workflow Orchestration  
**Company:** MyMark  
**Branch:** `feat/conversation-intelligence-mvp` (based on `origin/main` @ `d9f3113835360df4368ac39cf6a9232fa098da64`)  
**Repository:** `https://github.com/saidatthasharan/MyMark_SalesAgent_AI` (kept unchanged)

## Product Understanding
MyMark Conversation Intelligence processes customer interactions **after** they have been completed by external AI voice callers, human telecallers, contact centre executives, or support representatives.

MyMark is **not** a calling agent and **not** a live customer chatbot. It receives completed interaction transcripts and metadata, understands multilingual/code-mixed Indian and English transcripts without overwriting original evidence, correlates authoritative CRM/ERP records using verified identifiers, evaluates approved and effective company policies, extracts 7 layers of structured intelligence with verified citations, routes to the owning department, orchestrates approval-gated workflow actions under 4-tier governance, and aggregates cohort-safe Customer Pulse insights.

## Controlled MVP Vertical Slice (Implemented)
The operational vertical slice proves the complete Telugu-English personal-loan application-support journey:
`Completed interaction ingestion → MMI v2 multilingual transcript understanding → Requirement & intent extraction → Evidence identification → Sandbox CRM/ERP verified-ID correlation → Approved company policy retrieval (skipping draft/expired) → Application Support routing (NOT Sales) → Tier 3 Proposed Action & human approval → Confirmed Sandbox CRM case creation (SBX-CASE-*) + idempotent duplicate prevention → Execution audit trail → Cohort-qualified Customer Pulse aggregation.`

## Modules (9)
1. **Intelligence Overview** — Pipeline overview, KPIs, 1-click Telugu-English Application Support demo, recent records.
2. **Interaction Inbox** — Completed transcript ingestion (structured or speaker-labelled text), idempotency key deduplication, sandbox presets, and status filters.
3. **Interaction Intelligence** — Split immutable multilingual transcript viewer (Original / Redacted / Normalized), clickable evidence citations, Sandbox CRM/ERP correlation, approved vs skipped policy audit, and 7-layer structured intelligence.
4. **Findings & Actions** — 4-tier governance queue (`Read-Only`, `Low-Risk`, `Approval-Required`, `Restricted`), human Approve/Reject, confirmed Sandbox CRM write-back, idempotent re-execution test, Tier 4 Restricted block verifier, and immutable execution ledger.
5. **Customer Pulse** — Cohort-safe aggregate insights with sample size, denominator, minimum cohort threshold suppression/qualification, source coverage, and explicit limitations.
6. **Policy & Knowledge** — Versioned policy library strictly enforcing `approvalStatus === 'approved'` and effective/expiry dates, with conflict detection and policy creation/approval controls.
7. **CRM / ERP Integrations** — Clearly separated **MyMark Sandbox CRM** & **MyMark Sandbox ERP** (operational with demo records and health checks) vs **MyMark ERP**, **MyMark RevOps**, **MyMark ProcureIQ**, and **MyMark SalesOps IQ** (explicitly `Not Connected`).
8. **Evaluation & QA** — Post-interaction QA benchmarks (Telugu-English routing, Hinglish ambiguous name-only triage, Billing restricted refund guard) explicitly separating automated test results from human QA review.
9. **Settings & Audit** — Multi-tenant RBAC overview, Customer Pulse cohort threshold & retention configuration, domain-agnostic routing rules, and append-only audit trail.

## Scripts
```bash
npm run dev        # Start full-stack Express + Vite server on port 3000
npm run build      # Build production frontend bundle to dist/
npm run lint       # Run TypeScript type check (tsc --noEmit)
npm run lint:rules # Lint firestore.rules with @firebase/eslint-plugin-security-rules
npm test           # Execute Vitest automated test suites
```

## Security & Deployment Posture
- Cryptographic Firebase ID token verification (RSA-SHA256) and strict tenant RBAC on `/api/ci/*`.
- HMAC-SHA256 webhook signature verification (`crypto.timingSafeEqual`) with 5-minute timestamp window and replay cache on `/api/ci/webhooks/:provider`.
- Sensitive data (OTP, PIN, passwords, PAN, Aadhaar, payment cards) redacted before AI processing while preserving immutable original transcript segments.
- Local `firestore.rules` updated on `feat/conversation-intelligence-mvp` ONLY — **NOT deployed** to production Firebase without explicit release approval.
