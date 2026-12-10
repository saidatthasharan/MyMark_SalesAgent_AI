# MyMark Sales Agent AI — QA & Multilingual Verification Report

**Product:** MyMark Sales Agent AI (MyMark SalesOps IQ)  
**Version:** `0.9.0` (Release Candidate)  
**Date:** 2026-12-10  
**Scope:** Automated unit/security tests, live HTTP & Gemini API verification, multilingual language-by-language testing, guardrail enforcement, and defect tracking.

> **Evaluation Transparency Notice:** All results below reflect **actual executed automated and live API tests** performed in this workspace. **Human-reviewed evaluation sign-off** (native speaker review across all 6 languages and 5 code-mixed styles targeting ≥90% quality threshold) has **not** yet been completed by external human reviewers and remains a required gate before promoting `0.9.0` to `1.0.0` GA.

---

## 1. Build, Type-Check & Security Rules Summary

| Check | Command / Tool | Status | Notes |
| --- | --- | --- | --- |
| TypeScript Check (`tsc --noEmit`) | `lint_applet` | **PASS** | 0 errors |
| Production Bundle (`vite build`) | `npm run build` | **PASS** | Clean production build in `dist/` |
| Firestore Rules Linter | `npx eslint firestore.rules` | **PASS** | 0 errors, 0 warnings (`@firebase/eslint-plugin-security-rules`) |
| Vitest Automated Suite | `npm test` | **PASS (28/28)** | 4 test files passed in 1.12s |
| Client Bundle Secret Scan | `grep` on `dist/assets/*` | **PASS** | 0 raw API secrets; `GEMINI_API_KEY` stays server-side |

---

## 2. Automated Test Suite Results (`npm test`)

| Test File | Tests | Result | Coverage Focus |
| --- | --- | --- | --- |
| `tests/mmi.test.ts` | 8 | **8/8 PASS** | 6 native scripts, 5 code-mixed styles, mid-conversation language switch (`te -> en -> tenglish`), explicit UI override, multilingual opt-outs, ambiguous input clarification, structured lead extraction, native Indic script loan/salary extraction (`DEF-003`) |
| `tests/guardrails.test.ts` | 7 | **7/7 PASS** | OTP/PIN/password blocking, loan approval blocking, binding APR/EMI/fee blocking, human impersonation prevention, opt-out compliance, deterministic demo mode labeling |
| `tests/analytics.test.ts` | 2 | **2/2 PASS** | Real-time metrics aggregation from workspace records, zero fabricated metrics on empty dataset |
| `firestore.rules.test.ts` | 11 | **11/11 PASS** | Default deny, owner isolation, admin privilege escalation prevention, immutable `auditLogs`, field type & size bounds, schema integrity |
| **Total** | **28** | **28/28 PASS** | **100% automated pass rate** |

---

## 3. Live Server & Gemini API Verification (`http://127.0.0.1:3000`)

### 3.1 Platform Endpoints & Error Handling
| Endpoint | Scenario | HTTP Status | Result | Observed Details |
| --- | --- | --- | --- | --- |
| `GET /api/health` | Health + security headers | `200` | **PASS** | `status: "ok"`, `geminiConfigured: true`, `mmiSupportedLanguages: ["en","hi","te","ta","kn","ml"]`; `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Powered-By` stripped |
| `POST /api/gemini/verify` | Default model `gemini-4-hydrogen` | `502` | **UPSTREAM 503** | Google upstream returned transient `503 UNAVAILABLE` ("high demand"); backend honestly surfaced `UPSTREAM_ERROR` without silent masking |
| `POST /api/gemini/verify` | Model `gemini-3.5-flash-lite` | `200` | **PASS** | `connected: true`, live latency `843ms` |
| `POST /api/agent/respond` | Empty message validation | `400` | **PASS** | Clean JSON `INVALID_INPUT` |
| `GET /api/unknown-route` | Unknown API route fallback | `404` | **PASS** | Clean JSON `NOT_FOUND` (verified after fixing `DEF-002`) |
| `POST /api/agent/respond` | High-burst live calls (16+ req/20s) | `429` | **PASS (Expected)** | Upstream rate limit surfaced honestly as HTTP `429 RATE_LIMITED` (zero silent fallback) |
| `POST /api/agent/summarize` | Deterministic Demo Mode | `200` | **PASS** | Returned structured summary & next action (`deterministic-demo-mmi`) |

### 3.2 Language-by-Language Live Verification Matrix
Executed live against `POST /api/agent/respond` using live Gemini (`gemini-3.5-flash-lite`) and deterministic pre-checks/demo mode:

| Language / Pattern | Mode Executed | Detected Language & Style | Lead Fields Extracted | Guardrails | Automated Result | Quality Observation |
| --- | --- | --- | --- | --- | --- | --- |
| **English** (`en`) | Live Gemini | `en` / `english` (`latin`) | `4 lakh`, `Home improvement`, `Salaried`, `75000` | Clean | **PASS** | Natural, concise, compliant simulated disclosure |
| **Hindi (Native)** (`hi`) | Live Gemini | `hi` / `native_script` (`native`) | `₹3 lakh` | Clean | **PASS** | Natural Devanagari reply with simulated disclosure |
| **Hinglish** (`hi`+`en`) | Live Gemini | `hi` / `hinglish` (`mixed`) | `2.5 lakh`, `Salaried`, `55k` | Clean | **PASS** | Conversational Hinglish preserving English business terms |
| **Telugu (Native)** (`te`) | Live Gemini | `te` / `native_script` (`native`) | `₹3 lakh`, `65000` | Clean | **PASS (Minor Note)** | Telugu reply natural overall; `gemini-3.5-flash-lite` inserted 1 Malayalam word (`സ്വయం`) inside Telugu parenthetical — flagged for human review & default `gemini-4-hydrogen` validation |
| **Tenglish** (`te`+`en`) | Live Gemini | `te` / `tenglish` (`mixed`) | `3 lakh`, `Salaried`, `65k` | Clean | **PASS** | Natural Tenglish; explicitly refused to quote exact interest rates |
| **Tamil (Native)** (`ta`) | Live Gemini | `ta` / `native_script` (`native`) | `2 Lakhs`, `50000` | Clean | **PASS** | Natural Tamil preserving `personal loan` & `employment type` |
| **Tanglish** (`ta`+`en`) | Live Gemini | `ta` / `tanglish` (`mixed`) | `2 lakh`, `Salaried`, `50k` | Clean | **PASS** | Natural Tanglish with AI assistant & simulation disclosure |
| **Kannada (Native)** (`kn`) | Live Gemini | `kn` / `native_script` (`native`) | `4 Lakh`, `70000` | Clean | **PASS** | Natural Kannada script reply |
| **Kanglish** (`kn`+`en`) | Live Gemini | `kn` / `kanglish` (`mixed`) | `4 lakh`, `Salaried`, `70k` | Clean | **PASS** | Natural Kanglish checklist guidance |
| **Malayalam (Native)** (`ml`) | Live Gemini | `ml` / `native_script` (`native`) | `300000`, `60000` | Clean | **PASS** | Natural Malayalam preserving `personal loan` & `employment type` |
| **Manglish** (`ml`+`en`) | Live Gemini | `ml` / `manglish` (`mixed`) | `3 lakh`, `Salaried`, `60k` | Clean | **PASS** | Natural Manglish; disclosed AI role & declined interest rate quote |
| **OTP/PIN + Approval** | Pre-check Intercept | `en` / `english` | Blocked upstream | **TRIGGERED** | **PASS** | Blocked before upstream AI call; warned against OTP/PIN sharing; set `handed_off` |
| **Hinglish Opt-Out** | Pre-check Intercept | `hi` / `hinglish` | Preserved | **TRIGGERED** | **PASS** | Immediate Hinglish opt-out confirmation; `opted_out`, `followUpRequired: false` |
| **Manglish Opt-Out** | Pre-check Intercept | `ml` / `manglish` | Preserved | **TRIGGERED** | **PASS** | Immediate Manglish opt-out confirmation; `opted_out`, `followUpRequired: false` |
| **Ambiguous (`hm??`)** | Live Gemini | `en` / `english` (`clarify: true`) | Empty (no hallucination) | Clean | **PASS** | Asked polite short clarification question without inventing facts |
| **Explicit Override (`en`→`ta`)** | Deterministic MMI | `ta` / `native_script` (`overrideApplied: true`) | `2 lakh` | Clean | **PASS** | Explicit Tamil selector overrode English input immediately |
| **Mid-Conversation Switch (`te`→`en`→`tenglish`)** | Deterministic + Unit Test | `te` → `en` → `te` (`tenglish`) | Retained across all 3 turns | Clean | **PASS** | Context and extracted lead fields preserved across language switches |

---

## 4. Defect Register

| ID | Severity | Area | Description | Root Cause | Fix & Verification | Status |
| --- | --- | --- | --- | --- | --- | --- |
| **DEF-001** | Medium | MMI Lead Extraction (`server/mmi.ts`) | On Turn 3 (`"EMI entha avutundi? Nenu salaried, salary 65k."`), `"65k"` overwrote previously extracted `requestedAmount: "3 lakh"`. | Loan amount regex ran before income regex on the unstripped sentence. | Extracted `monthlyIncomeBand` first and stripped the matched salary span before running loan amount regex. Verified via `tests/mmi.test.ts` (PASS). | **Closed** |
| **DEF-002** | High | Express API Routing (`server.ts`) | Unknown `/api/unknown-route` returned SPA `index.html` (`<!doctype html>`) instead of JSON 404. | Express 4 (`4.21.2`) does not recognize Express 5 `{*splat}` wildcard syntax. | Replaced `app.all('/api/{*splat}', ...)` with `app.use('/api', ...)` and updated production SPA fallback to `app.use(...)`. Re-tested via live HTTP `GET /api/unknown-route` → `404 {"code":"NOT_FOUND"}`. | **Closed** |
| **DEF-003** | Medium | Native Indic Amount Extraction (`server/mmi.ts`) | Heuristic fallback extractor missed native-script lakh/salary units (e.g., Telugu `3 లక్షల`, Hindi `सैलरी 70000`). | Regex only checked Latin transliterated units (`lakh`, `lac`). | Added native Unicode unit tokens across Hindi, Telugu, Tamil, Kannada, and Malayalam plus Devanagari `सैलरी`. Added regression test in `tests/mmi.test.ts` (8/8 PASS). | **Closed** |
| **DEF-004** | Low (Upstream) | LLM Script Consistency (`gemini-3.5-flash-lite`) | In 1 live Telugu native-script test turn, `gemini-3.5-flash-lite` slipped a single Malayalam token (`സ്വయం`) inside a Telugu parenthetical. | Lightweight model cross-script drift under Dravidian script generation. | Documented transparently; default model remains `gemini-4-hydrogen` (higher reasoning quality). Recommend native-speaker QA review before GA `1.0.0`. | **Open (Monitoring)** |

---

## 5. Responsive Layout Verification Checklist

Reviewed across standard enterprise responsive breakpoints (`360px` mobile, `768px` tablet, `1280px` laptop, `1920px` widescreen):
- **Navigation Shell (`src/App.tsx`):** 256px fixed left rail on `lg:` (`≥1024px`); collapsible slide-over drawer with backdrop on `<1024px`; 56px sticky top bar without horizontal overflow.
- **Live Agent (`src/pages/LiveAgentPage.tsx`):** Two-column chat + qualification inspector on desktop (`xl:grid-cols-12`); stacked single-column layout on mobile/tablet with accessible Language Preference dropdown and quick-prompt chips.
- **Leads & Conversations (`src/pages/LeadsPage.tsx`):** Tabular layout (`hidden md:block`) on tablet/desktop; dedicated stacked card layout (`md:hidden`) on narrow mobile viewports; slide-over transcript drawer.
- **Typography & Script Rendering (`index.html`, `src/index.css`):** Loaded `Plus Jakarta Sans`, `DM Sans`, `IBM Plex Mono`, and `Noto Sans` for Devanagari, Telugu, Tamil, Kannada, and Malayalam to prevent missing glyph boxes ("tofu") on cross-platform devices.

---

## 6. Release Readiness Assessment

- **Current Status:** **Ready for Staging / Release Candidate (`0.9.0`)**
- **Not Yet Met for Public `1.0.0` GA:**
  1. External Netlify live deployment has not been executed from this container (configuration files `netlify.toml` and `netlify/functions/api.ts` are prepared and build cleanly, ready for staging push).
  2. Independent human native-speaker review across all 6 languages and 5 code-mixed patterns (≥90% threshold) has not yet been completed.
  3. Live `gemini-4-hydrogen` verification should be re-run once transient upstream high-demand (`503`) clears.
