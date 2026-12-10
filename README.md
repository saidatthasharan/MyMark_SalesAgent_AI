# MyMark Sales Agent AI

**Product Family:** MyMark SalesOps IQ  
**Company:** MyMark  
**Version:** `0.9.0` (Release Candidate)  
**Category:** AI-powered conversational sales automation and lead qualification.

## Overview
MyMark Sales Agent AI is an enterprise SaaS workspace for deploying, configuring, evaluating, and monitoring conversational AI sales qualification agents for India and global markets. It includes **MyMark Multilingual Intelligence (MMI)** supporting 6 primary languages (`English`, `Hindi`, `Telugu`, `Tamil`, `Kannada`, `Malayalam`) and 5 Indian code-mixed communication styles (`Hinglish`, `Tenglish`, `Tanglish`, `Kanglish`, `Manglish`) across native scripts and Romanised text. The initial personal-loan scenario operates strictly as a **simulated demonstration** with mandatory financial and customer data guardrails enforced both in model instructions and deterministic server-side validators.

## Modules
1. **Overview** — Real computed conversation KPIs, system health verification, recent leads, quick actions, and operational activity log.
2. **Live Agent** — Active Gemini-powered multilingual qualification workspace (plus an explicitly labeled Deterministic Demo toggle), optional Language Preference override (`Automatic` default), live MMI detection readout, structured language-independent lead extraction, intent/objection detection, human handoff, and conversation summarization.
3. **Agent Configuration** — Persona identity, tone, 6 supported languages, conversation opening, qualification questions, knowledge sources, guardrails, and escalation rules.
4. **Leads & Conversations** — Searchable, filterable lead directory with responsive mobile cards, disposition/follow-up management, and full multilingual conversation transcript inspection.
5. **Evaluation Lab** — Multilingual scenario management (7 starter scenarios across all 6 languages & code-mixed patterns), live multi-turn Gemini simulation execution, per-language pass-rate rollups, rubric & guardrail pass/fail grading, and immutable evaluation reports.
6. **Analytics** — Real-time computed metrics and interactive charts derived strictly from stored conversations and evaluation runs.
7. **Integrations** — Server-side Gemini model connectivity test, Cloud Firestore health status, MMI engine status, and transparent roadmap listing planned MyMark ecosystem integrations (MyMark ERP, MyMark RevOps, MyMark ProcureIQ, MyMark SalesOps IQ — all clearly marked Planned / Not Connected).
8. **Settings** — Workspace preferences, transcript retention configuration, security controls overview, and append-only audit trail.

## Tech Stack
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, Google Fonts (`Plus Jakarta Sans`, `DM Sans`, `IBM Plex Mono`, `Noto Sans` for Devanagari/Telugu/Tamil/Kannada/Malayalam)
- **Backend:** Node.js + Express (`server.ts`) on port `3000`, plus Netlify Functions parity (`netlify.toml`, `netlify/functions/api.ts`)
- **Multilingual & AI Engine:** `server/mmi.ts` + `server/guardrails.ts` + `@google/genai` (server-side only, default model `gemini-4-hydrogen`, optional `gemini-3.5-flash-lite`; voice-ready text-first architecture)
- **Database & Auth:** Firebase Authentication (Google Sign-In) + Cloud Firestore with hardened security rules (`firestore.rules`)
- **Testing:** Vitest (`npm test` — 28 automated tests) and ESLint Firestore Rules plugin (`npm run lint:rules`)

## Documentation
- `PRD.md` — Product Requirements Document
- `AGENT_BEHAVIOR_SPEC.md` — MMI multilingual behavior, guardrails & voice-ready specification
- `SYSTEM_ARCHITECTURE.md` — Frontend, backend, MMI, and Firestore architecture
- `DESIGN_SYSTEM.md` — Enterprise SaaS design tokens and component standards
- `API_DOCUMENTATION.md` — `/api/*` endpoint specifications
- `DATABASE_SCHEMA.md` & `firebase-blueprint.json` — Firestore collections and rules
- `QA_REPORT.md` & `TEST_PLAN.md` — Test results, language-wise report, and Defect Register
- `SECURITY_REVIEW.md` & `walkthrough.md` — Security controls and walkthrough
- `DEPLOYMENT_GUIDE.md`, `RELEASE_NOTES.md`, `CHANGELOG.md` — Release and Netlify deployment guide

## Scripts
```bash
npm run dev        # Start full-stack Express + Vite server on port 3000
npm run build      # Build production frontend bundle to dist/
npm run start      # Run production server (set NODE_ENV=production)
npm run lint       # Run TypeScript type check (tsc --noEmit)
npm run lint:rules # Lint firestore.rules with @firebase/eslint-plugin-security-rules
npm test           # Execute Vitest automated test suites (28 tests)
```

## Environment Variables
Configure secrets via your deployment platform (never commit `.env` files):
- `GEMINI_API_KEY` — Required server-side API key for live Gemini inference.
- `APP_URL` — Hosting URL.
- `PORT` — Server port (defaults to `3000`).
