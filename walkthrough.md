# MyMark Sales Agent AI — Build & Verification Walkthrough

**Product:** MyMark Sales Agent AI (MyMark SalesOps IQ)  
**Version:** `0.9.0` (Release Candidate)

---

## What Was Built

1. **Unified Enterprise SaaS Design System & 8 Modules:**
   - **Overview:** Workspace summary, live metrics computed from actual records, recent activity, quick actions, and system health.
   - **Live Agent:** Real-time conversational interface with optional Language Preference selector (`Automatic`, `English`, `Hindi`, `Telugu`, `Tamil`, `Kannada`, `Malayalam`), live MMI detection readout, multilingual quick prompts, explicitly labeled Deterministic Demo Mode toggle, human handoff, and conversation summarization.
   - **Agent Configuration:** Editable persona, tone, Gemini model selection (`gemini-4-hydrogen` / `gemini-3.5-flash-lite`), 6 supported languages, guardrails, qualification questions, escalation rules, and knowledge sources.
   - **Leads & Conversations:** Searchable lead pipeline with desktop table, mobile card layout, structured language-independent fields, and transcript drawer.
   - **Evaluation Lab:** Scripted multi-turn evaluation runner with 7 starter scenarios (including Hinglish, Telugu/Tenglish switching, Tamil/Tanglish, Kannada/Kanglish OTP safety, Malayalam/Manglish opt-out, and ambiguous input) plus per-language pass-rate rollups.
   - **Analytics:** Recharts visualizations derived exclusively from stored conversations and evaluation runs.
   - **Integrations:** Live Gemini connectivity test, Cloud Firestore connection status, MMI engine status, and clearly labeled *"Planned — Not Connected"* cards for future MyMark ERP, RevOps, ProcureIQ, and SalesOps IQ integrations.
   - **Settings:** Workspace preferences, retention summary, security posture, and immutable audit log viewer.

2. **MyMark Multilingual Intelligence (MMI):**
   - Reusable server-side engine (`server/mmi.ts`) supporting English, Hindi, Telugu, Tamil, Kannada, Malayalam, and natural Indian code-mixed patterns (Hinglish, Tenglish, Tanglish, Kanglish, Manglish) across native scripts and Romanised text.
   - Preserves original prospect messages verbatim while extracting consistent, language-independent lead fields across mid-conversation language switches.
   - Text-first MVP with a voice-ready request envelope (`modality`, `transcriptConfidence`) for future speech integration.

3. **Cloud Firestore Persistence & Netlify Readiness:**
   - Provisioned Firebase project with Google Sign-In, owner-scoped Firestore collections, and Local Session Preview mode when signed out.
   - Added `netlify.toml` and `netlify/functions/api.ts` reusing the exact server-side MMI, guardrail, and Gemini modules.

---

## Verification Executed

- **Automated Tests (`npm test`):** 28/28 tests passed across `tests/mmi.test.ts` (8), `tests/guardrails.test.ts` (7), `tests/analytics.test.ts` (2), and `firestore.rules.test.ts` (11).
- **Live Server & Multilingual API Verification:** Tested `/api/health`, `/api/gemini/verify`, `/api/agent/respond`, `/api/agent/summarize`, invalid input (`400`), unknown API route (`404`), all 6 primary languages, all 5 code-mixed patterns, explicit language override, mid-conversation language switching, OTP blocking, and multilingual opt-outs.
- **Defects Found & Fixed During QA:**
  - `DEF-001`: Prevented salary numbers from overwriting previously captured loan amounts.
  - `DEF-002`: Fixed Express 4 `/api/*` 404 fallback so unknown API routes return JSON `404` instead of SPA HTML.
  - `DEF-003`: Added native Indic script lakh/thousand and Devanagari salary recognition to heuristic lead extraction.

---

# Security Summary

- **Server-Side Secret Isolation:** Your Gemini API key is stored and used exclusively on the server (`process.env.GEMINI_API_KEY`); verified zero secret exposure in the built browser bundle and zero client-side key inputs.
- **Owner-Scoped Database Rules & Immutable Audit Logs:** Deployed Cloud Firestore rules enforce per-user workspace isolation, block privilege escalation to admin roles, validate field types and lengths, and prevent modification or deletion of audit logs.
- **Pre-AI Credential & Financial Guardrails:** Customer messages containing OTPs, PINs, passwords, or multilingual opt-out requests are intercepted deterministically on the server before reaching upstream AI services, alongside strict rules against approving loans or quoting binding rates/EMIs.
- **Input Validation & Response Hardening:** API endpoints enforce strict payload validation (`100kb` limit, message length bounds), per-IP rate limiting, clean JSON error responses, and standard HTTP security headers (`nosniff`, `Referrer-Policy`, `Permissions-Policy`).
- **Recommended Next Step:** Before sharing the workspace broadly in production, please review `/firestore.rules` directly to confirm access policies and admin settings align with your requirements, and run a lockfile-backed dependency audit in your CI/CD pipeline.
