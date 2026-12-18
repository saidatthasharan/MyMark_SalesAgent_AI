# Security Review — MyMark Conversation Intelligence (Controlled Pilot)

## Scope and evidence

This is a repository-level review for an **internal demo / controlled pilot**, not a production security certification. Verify every listed control against the exact deployment commit and host before enabling pilot users. Automated CI passing does not replace hosted testing, Firebase rules emulator execution, or deployment evidence.

## Controls represented in the codebase

1. **Firebase ID token verification** (`server/auth.ts`): documented validation includes RS256/kid, issuer, audience, expiry/issued-at, subject, and verified email.
2. **Tenant authorization and RBAC** (`server/auth.ts`, `server/security.ts`, `firestore.rules`): API tenant membership and role checks; sandbox access is intended to be restricted to `tenant_mymark_sandbox`. Test positive and negative tenant boundary cases on the hosted build.
3. **Webhook integrity** (`server/security.ts`, `server/ciHandlers.ts`): HMAC-SHA256/timing-safe comparison and timestamp/replay checks are documented. Replay-cache durability is limited by its in-memory implementation.
4. **Sensitive-data redaction** (`server/security.ts`, `server/mmi.ts`): OTP, PIN, password, PAN, Aadhaar, and payment-card patterns are intended to be redacted before AI processing. Validate with explicit test fixtures and ensure logs are redacted too.
5. **Prompt-injection containment** (`server/security.ts`, `server/intelligenceEngine.ts`): transcript inputs are treated as untrusted data and scanned/wrapped before optional model calls. This is defense-in-depth, not a guarantee against all prompt injection.
6. **Restricted action hard-blocks** (`server/actionEngine.ts`): financial/legal actions listed in the implementation are designed to return `403 RESTRICTED_ACTION_PROHIBITED`. Confirm on hosted API; do not connect real money or consequential approval workflows in pilot.
7. **Firestore rules**: rules lint and invariant checks are CI evidence only. Emulator execution and explicit review/deployment evidence remain required before relying on Firestore rules for a production data path.

## Persistence and deployment caveats

- **Latest main includes a filesystem snapshot repository adapter** with tenant-hashed filenames, atomic snapshot replacement, lazy hydration, and tracked nested mutations. This improves local restart recovery compared with volatile in-memory state.
- **Filesystem storage is not a managed shared database.** It does not establish multi-process consistency, serverless durability, shared storage across replicas, backup/PITR, or production tenant data lifecycle guarantees. Only use it for a tightly controlled single-instance pilot on a verified persistent disk, or configure a managed tenant-scoped persistence backend first.
- **Rate limiting and webhook replay cache are in-memory** according to the current security notes. These controls do not coordinate across instances and can reset on process restart. A multi-instance deployment requires shared storage (for example Redis/Firestore TTL) plus tests.
- Firebase Emulator rule execution has previously been blocked in the local environment by missing Java. Resolve this in a Java-enabled CI/emulator environment; do not treat static lint as equivalent.
- Secrets must be supplied through host secret management, never committed or exposed in frontend bundles. Verify log redaction and secret rotation procedures.

## Pilot security gate — required evidence

- Invite-only auth and verified authorized domains.
- Hosted tenant isolation tests, including unauthorized tenant rejection.
- Hosted persistence restart/recovery and deletion checks, with backend topology documented.
- Redaction checks for sensitive values in model input and logs.
- Server-side restricted action denial checks.
- Emulator-backed Firestore rules tests and deployment evidence for any Firestore-backed path.
- Monitoring/incident owner, rollback target, pilot-user notification, and no sensitive production data.
- Explicitly sandbox/mock CRM and ResolveIQ; no production OAuth or real write-back.

## Public GA is out of scope

Do not represent the product as public-GA-ready until managed shared persistence, distributed rate/replay protection, Firebase rules deployment evidence, expanded security regression coverage, hosted E2E, and human multilingual quality acceptance are complete and signed off.
