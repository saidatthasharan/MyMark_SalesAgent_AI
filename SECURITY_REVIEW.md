# MyMark Sales Agent AI — Security & Privacy Review

**Product:** MyMark Sales Agent AI (MyMark SalesOps IQ)  
**Version:** `0.9.0` (Release Candidate)  
**Date:** 2026-12-10

---

## 1. Security Architecture Summary

MyMark Sales Agent AI implements defense-in-depth across its React frontend, Express/Netlify server-side API proxy, Cloud Firestore security rules, and multilingual financial guardrails.

| Security Domain | Implemented Control | Verification |
| --- | --- | --- |
| **API Secret Isolation** | `GEMINI_API_KEY` is read strictly on the server (`server/geminiService.ts`) via `process.env.GEMINI_API_KEY`. Zero browser API key UI, zero `VITE_` secret prefix, and zero `vite.config.ts` key injection. | Verified via `vite.config.ts` audit and `dist/assets/*` scan (0 secret matches). |
| **Authentication & Ownership** | Firebase Google Sign-In (`src/lib/firebase.ts`). Every workspace document (`agentConfigs`, `conversations`, `messages`, `evaluationScenarios`, `evaluationRuns`, `auditLogs`) is scoped by `ownerId == request.auth.uid`. | Verified via `firestore.rules` + 11 passing Vitest rules tests. |
| **Role & Privilege Protection** | Users cannot self-assign `role: "admin"` on create or elevate role on update. Only the bootstrapped administrator email (`sds.inaganti@gmail.com`) or existing verified admin documents receive admin status. | Verified in `firestore.rules` & `firestore.rules.test.ts`. |
| **Immutable Audit Trail** | `auditLogs` allows authenticated owner creation with strict schema validation and explicitly denies all `update` and `delete` operations (`allow update, delete: if false;`). | Verified via `firestore.rules` & `npx eslint firestore.rules` (0 errors). |
| **HTTP Hardening** | Express sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-DNS-Prefetch-Control: off`, disables `X-Powered-By`, enforces `100kb` JSON body cap, and applies a per-IP sliding-window rate limiter (`60 req/min`). | Verified live on `http://127.0.0.1:3000/api/health`. |
| **Input Validation & Bounds** | Server routes validate message presence, type, length (`≤4,000` chars), history slice (`≤20` turns), and valid enum values for language preferences and modalities; invalid inputs return structured HTTP `400`. Unknown `/api/*` routes return JSON `404`. | Verified via live HTTP tests (`400 INVALID_INPUT`, `404 NOT_FOUND`). |
| **Sensitive Credential Interception** | Prospect messages containing OTPs, PINs, passwords, CVVs, or banking credentials are intercepted **deterministically before** being forwarded to Gemini upstream, preventing credential leakage to external AI APIs. | Verified in `server/geminiService.ts`, `tests/guardrails.test.ts`, and live `Guardrail_OTP` test. |
| **Multilingual Opt-Out Compliance** | Opt-out requests across all 6 languages and Romanised variants are intercepted deterministically, setting `qualificationStatus = "opted_out"` and `followUpRequired = false`. | Verified in `tests/mmi.test.ts` and live Hinglish/Manglish tests. |
| **Safe Rendering** | React JSX bindings are used throughout; no `dangerouslySetInnerHTML`, no `innerHTML`, and no dynamic `eval` / `new Function`. | Codebase audit confirmed. |

---

## 2. Cloud Firestore Security Rules Audit (`firestore.rules`)

- **Default Deny:** Unmatched paths are denied by default (`match /{document=**} { allow read, write: if false; }`).
- **Schema Validation:** Every writable collection enforces `hasOnlyAllowedFields(...)`, strict type checks, string length limits (matching `SCHEMA_LIMITS` in `src/types/domain.ts`), and `ownerId` immutability on updates.
- **Static Rules Linting:** `npx eslint firestore.rules` with `@firebase/eslint-plugin-security-rules` passed with **0 errors and 0 warnings**.
- **Deployment:** Rules were deployed directly to the provisioned Firebase project (`company-shade-883b3`, database `ai-studio-74904cbb-8547-486e-a0b4-a9cb6f8ba2e3`).

> **Recommended Action Before Broad Production Sharing:** Review `/firestore.rules` directly to confirm workspace ownership, retention expectations, and admin email settings match your organization's security policy.

---

## 3. Dependency & Supply-Chain Audit

- **Runtime Audit Note:** `npm audit --omit=dev` could not run inside this container because no `package-lock.json` lockfile is present (`ENOLOCK`).
- **Required Pre-GA Action:** Generate a lockfile (`npm install --package-lock-only`) in CI/CD and run `npm audit --omit=dev` (blocking on High/Critical vulnerabilities) prior to deploying to production on Netlify.
- **Secret Hygiene in Git:** `.gitignore` explicitly excludes `.env*` (preserving only placeholder `.env.example`), `node_modules/`, `dist/`, and `*.log`.

---

## 4. Residual Risks & Staging Recommendations

1. **Serverless Rate Limiting on Netlify:** The Express server (`server.ts`) uses an in-memory per-IP rate limiter suited for single-instance Node servers; when deploying to stateless Netlify Functions (`netlify/functions/api.ts`), pair it with Netlify Edge rate limiting or a distributed store (e.g., Upstash Redis) for high-traffic production protection.
2. **Firebase Auth Verification on `/api/*`:** Currently `/api/agent/*` is accessible for both signed-in cloud workspaces and Local Session Preview mode. For multi-tenant production beyond public demo/staging, add Firebase ID token verification (`Authorization: Bearer <idToken>`) on `/api/*` routes.
3. **Human Native-Speaker Review:** Confirm multilingual guardrail phrasing and script purity across all 6 Indian languages before promoting from `0.9.0` RC to `1.0.0`.
