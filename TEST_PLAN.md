# Test Plan — MyMark Sales Agent AI

## 1. Automated Verification Suites
- **TypeScript Type Check:** `npm run lint` (`tsc --noEmit`) — zero errors.
- **Production Bundle Build:** `npm run build` (`vite build`) — clean asset output to `dist/`.
- **Firestore Security Rules Linting:** `npm run lint:rules` (`eslint firestore.rules`) — zero security-rules plugin violations.
- **Automated Unit & Security Tests (`npm test` via Vitest):**
  - `firestore.rules.test.ts` — 11 tests verifying all Dirty Dozen invariants, default-deny gate, verified email requirement, ID hardening, strict `hasAll`/`hasOnly` keys, Master Gate parent checks, server `request.time`, terminal opt-out lock, and immutable audit logs.
  - `tests/guardrails.test.ts` — 7 tests verifying unauthorized loan approval blocking, invented APR/fee blocking, OTP/password/PIN blocking, human impersonation blocking, opt-out termination, human handoff escalation, and structured field extraction.
  - `tests/analytics.test.ts` — 2 tests verifying zero-state and populated analytics math.

## 2. Live API & Integration Tests
- `GET /api/health` — confirms HTTP 200, version `0.9.0`, security headers, and `geminiConfigured` boolean without exposing secrets.
- `POST /api/agent/respond` (Deterministic Demo & Live Gemini) — verifies structured JSON contract, validation errors (`400` on empty message), and guardrail triggers.
- `POST /api/gemini/verify` — verifies real Gemini API connectivity and latency when `GEMINI_API_KEY` is present, or clear `503 API_KEY_MISSING` when absent.
- `GET /api/unknown` — confirms JSON `404` without falling through to SPA HTML.

## 3. Responsive & UI Verification Matrix
Verify zero horizontal overflow, legible typography, accessible controls, and proper mobile alternatives across:
`360px`, `390px`, `768px`, `1024px`, `1280px`, `1440px`, and `1920px`.
