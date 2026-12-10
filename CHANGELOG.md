# Changelog — MyMark Sales Agent AI

All notable changes to this project follow semantic versioning (`0.1.0` prototype, `0.2.0` refinement, `0.9.0` release candidate, `1.0.0` approved release).

## [0.9.0] - 2026-12-10 (Release Candidate)
### Added
- **MyMark Multilingual Intelligence (MMI)** (`server/mmi.ts`) supporting English, Hindi, Telugu, Tamil, Kannada, Malayalam, and 5 code-mixed patterns (Hinglish, Tenglish, Tanglish, Kanglish, Manglish) across native scripts and Romanised text, with voice-ready input envelope (`modality`, `transcriptConfidence`).
- Full-stack Express backend (`server.ts`) with `/api/health`, `/api/gemini/verify`, `/api/agent/respond`, `/api/agent/summarize`, and `/api/agent/evaluate`, plus Netlify deployment parity (`netlify.toml`, `netlify/functions/api.ts`).
- Server-side `@google/genai` service (`server/geminiService.ts`) using `gemini-4-hydrogen` and `gemini-3.5-flash-lite` with single-pass multilingual structured JSON schemas, bounded retries, error classification, and IP rate limiting.
- Deterministic multilingual financial & privacy guardrail validator (`server/guardrails.ts`) and clearly labeled Deterministic Demo Mode.
- Provisioned Firebase Authentication (Google) and Cloud Firestore with `firebase-blueprint.json`, ESLint-verified `firestore.rules`, and `firestore.rules.test.ts`.
- Unified enterprise design system (`src/index.css`, `src/components/ui/Primitives.tsx`) with Noto Sans Indic font coverage and 8 standardized workspace modules (`Overview`, `Live Agent`, `Agent Configuration`, `Leads & Conversations`, `Evaluation Lab`, `Analytics`, `Integrations`, `Settings`).
- Automated Vitest test suites (28 tests across `tests/mmi.test.ts`, `tests/guardrails.test.ts`, `tests/analytics.test.ts`, and `firestore.rules.test.ts`).
- Complete synchronized repository documentation suite (`README.md`, `PRD.md`, `AGENT_BEHAVIOR_SPEC.md`, `SYSTEM_ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `USER_FLOWS.md`, `TEST_PLAN.md`, `QA_REPORT.md`, `SECURITY_REVIEW.md`, `DEPLOYMENT_GUIDE.md`, `RELEASE_NOTES.md`, `CHANGELOG.md`, `walkthrough.md`).

### Fixed
- `DEF-001`: Prevented extracted salary values from overwriting previously captured `requestedAmount` during multi-turn code-mixed conversations.
- `DEF-002`: Replaced Express 5 `{*splat}` wildcard syntax in `server.ts` with Express 4-compatible middleware so unmatched `/api/*` paths return JSON `404` instead of SPA HTML.
- `DEF-003`: Added native Indic script lakh/thousand units and Devanagari salary terms to heuristic multilingual lead field extraction.
