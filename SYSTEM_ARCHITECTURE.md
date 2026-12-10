# System Architecture — MyMark Sales Agent AI

## 1. High-Level Topology
MyMark Sales Agent AI runs as a unified full-stack TypeScript web application on port `3000`:
- **Browser Client (`/src`):** React 19 SPA with centralized `WorkspaceContext`, unified design system (`src/components/ui/Primitives.tsx`), Firebase Auth + Firestore SDK (`src/lib/firebase.ts`), and typed HTTP client (`src/lib/apiClient.ts`).
- **Express Backend (`/server.ts`):** Hosts all `/api/*` endpoints, applies security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), enforces per-IP sliding-window rate limiting (`60 req/min`), and serves Vite middleware in dev or static `dist/` in production.
- **AI & Guardrail Services (`/server/geminiService.ts`, `/server/guardrails.ts`):** All `@google/genai` SDK calls execute strictly server-side using `process.env.GEMINI_API_KEY`. Every prospect turn passes through pre-check safety inspection, structured JSON Gemini generation with bounded exponential-backoff retries (max 2 retries), and deterministic post-response guardrail validation.
- **Persistence (`/firestore.rules`, `/firebase-blueprint.json`):** Cloud Firestore stores 7 owner-isolated collections (`users`, `agentConfigs`, `conversations`, `conversations/{id}/messages`, `evaluationScenarios`, `evaluationRuns`, `auditLogs`).

## 2. Trust Boundaries
1. **Browser <-> Express API:** Untrusted client JSON payloads are size-capped (`100kb`) and schema-validated before reaching Gemini. `GEMINI_API_KEY` never crosses into browser bundles.
2. **Express API <-> Gemini API:** Uses `@google/genai` v3.9+ with explicit `responseSchema` validation, error classification (401/403, 404, 429, 502, 503), and zero silent error masking.
3. **Browser <-> Cloud Firestore:** Authenticated via Firebase Google Sign-In (`email_verified == true`). Every read, list, create, update, and delete is governed by `firestore.rules` enforcing owner isolation, strict keys (`hasAll`/`hasOnly`), bounded field sizes, server-side `request.time` timestamps, and append-only immutability for `auditLogs` and `evaluationRuns`.
