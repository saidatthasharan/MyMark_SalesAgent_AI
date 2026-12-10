# MyMark Conversation Intelligence — System Architecture

## 1. Core Architectural Shift
MyMark operates as a **post-interaction intelligence, evidence, and workflow orchestration layer** sitting downstream of external interaction channels (AI callers, telecallers, contact centres).

```
External Interaction Sources (AI Callers / Telecallers / Webhooks / Manual Entry)
        │  [HMAC-SHA256 + Timestamp Replay Protection OR Firebase JWT + Tenant RBAC]
        ▼
1. Idempotent Ingestion Pipeline (`server/ingestion.ts`)
        │  [SHA-256 idempotencyKey(tenantId, sourceProvider, externalRef)]
        ▼
2. MMI v2 Segment Engine (`server/mmi.ts`) + Redaction & Prompt-Injection Isolation (`server/security.ts`)
        │  [Immutable originalText | redactedText | normalizedText | language switch timeline]
        ▼
3. Verified-ID CRM/ERP Correlation (`server/connectors/sandboxCrmErp.ts`)
        │  [Strict customerId/applicationId/phone/email match; name-only -> ambiguous_needs_review]
        ▼
4. Approved Policy Engine (`server/policyEngine.ts`)
        │  [Strictly approved + effectiveDate <= now <= expiryDate; surfaces conflicts & missing gaps]
        ▼
5. 7-Layer Intelligence & Config-Driven Routing (`server/intelligenceEngine.ts`)
        │  [Optional Live Gemini (redacted + XML delimited) or Deterministic Sandbox + Citation Gate]
        ▼
6. 4-Tier Action Governance & Idempotent Execution (`server/actionEngine.ts`)
        │  [Tier 3 requires human approval; Tier 4 Restricted hard-blocked; confirmed SBX-CASE-*]
        ▼
7. Tenant Store, Customer Pulse & Post-Interaction QA (`server/ciStore.ts`)
```

## 2. Backend Parity
- **Express (`server.ts`)** and **Netlify Functions (`netlify/functions/api.ts`)** both delegate all `/api/ci/*` routes to the shared security-enforced dispatcher `server/ciHandlers.ts`, preserving raw request bodies for exact HMAC verification, 100 KB payload limits, and identical security headers.

## 3. Data & Connector Isolation
- **Multi-tenant model (`src/types/ci.ts`, `firestore.rules`):** Every interaction, transcript segment, evidence reference, policy document, proposed action, execution record, and audit entry is scoped by `tenantId`.
- **Sandbox vs Live Ecosystem:** `MyMark Sandbox CRM` and `MyMark Sandbox ERP` are explicitly marked `isSandbox: true`. `MyMark ERP`, `MyMark RevOps`, `MyMark ProcureIQ`, and `MyMark SalesOps IQ` are explicitly marked `Not Connected`.
- **Production Rules Safeguard:** Multi-tenant Firestore rules in `firestore.rules` and `firebase.json` are committed locally on `feat/conversation-intelligence-mvp` and have **not** been deployed to production Firebase.
