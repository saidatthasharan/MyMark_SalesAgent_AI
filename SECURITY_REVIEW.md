# Security Review — MyMark Conversation Intelligence (Phase 2 MVP)

## Verified Security Controls
1. **Cryptographic Firebase ID Token Verification (`server/auth.ts`):** Validates `RS256`, `kid`, RSA-SHA256 signature against Google public x509 certificates, `iss`, `aud === company-shade-883b3`, `exp`, `iat`, `sub`, and `email_verified === true`.
2. **Strict Multi-Tenant Isolation & RBAC (`server/auth.ts`, `server/security.ts`, `firestore.rules`):** Every `/api/ci/*` route enforces tenant membership and least-privilege role permissions (`tenant_admin`, `ops_manager`, `approver`, `analyst`, `reviewer`, `auditor`). Sandbox Preview is restricted exclusively to `tenant_mymark_sandbox` and returns `403 SANDBOX_TENANT_ONLY` for any other tenant.
3. **Webhook HMAC & Replay Protection (`server/security.ts`, `server/ciHandlers.ts`):** Raw request bodies are verified via HMAC-SHA256 with `crypto.timingSafeEqual`, a 5-minute timestamp window, and a replay cache rejecting duplicate deliveries.
4. **PII / Credential Redaction & Evidence Immutability (`server/security.ts`, `server/mmi.ts`):** OTPs, PINs, passwords, Indian PAN, Aadhaar numbers, and payment cards are redacted prior to AI processing without mutating `originalText` on transcript segments.
5. **Prompt-Injection Isolation (`server/security.ts`, `server/intelligenceEngine.ts`):** Untrusted transcript inputs are scanned for instruction-override phrasing, flagged in risk compliance output, and wrapped inside `<UNTRUSTED_TRANSCRIPT_DATA>` delimiters before optional Gemini calls.
6. **4-Tier Action Governance & Tier 4 Hard-Block (`server/actionEngine.ts`):** `approve_loan`, `reject_loan`, `make_credit_decision`, `promise_financial_terms`, `alter_pricing`, `execute_payment`, `issue_refund`, and `binding_legal_determination` are hard-blocked at the server (`403 RESTRICTED_ACTION_PROHIBITED`).
7. **Firestore Rules Validation (`firestore.rules`, `firestore.rules.test.ts`):** Validated via `@firebase/eslint-plugin-security-rules` (0 errors) and automated invariant tests. Rules remain **local on `feat/conversation-intelligence-mvp`** and have **not** been deployed to production Firebase.

## Known Environment Limitation & Remaining Security Work
- **Firebase Emulator Suite (JVM unavailable):** This build container does not have a Java runtime (`java: not found`), so live Firestore Emulator rule execution could not be executed locally; `firebase.json` is configured so CI/local JVM environments can execute emulator tests directly.
- **Persistence Backend:** In-memory tenant state (`server/ciStore.ts`) powers the Phase 2 sandbox vertical slice; production persistence requires wiring server-side Firestore Admin SDK / persistent store after rules approval.
- **Distributed Rate Limiting & Replay Cache:** Current rate limiter and webhook replay cache are single-instance in-memory; multi-instance production deployment should use shared Redis/Firestore TTL storage.
