# Release Notes — MyMark Sales Agent AI v0.9.0 (Release Candidate)

**Release Date:** 2026-12-10  
**Product:** MyMark Sales Agent AI (MyMark SalesOps IQ)  
**Version:** `0.9.0` (Release Candidate)

## Highlights
- **MyMark Multilingual Intelligence (MMI):** Automatic language, script, and code-mixed detection across 6 primary Indian/English languages (`English`, `Hindi`, `Telugu`, `Tamil`, `Kannada`, `Malayalam`) and 5 code-mixed patterns (`Hinglish`, `Tenglish`, `Tanglish`, `Kanglish`, `Manglish`). Preserves original customer text alongside language-independent lead extraction, mid-conversation language switching without context loss, and an optional UI Language Preference override.
- **Unified Enterprise Design System:** Consistent typography (`Plus Jakarta Sans`, `DM Sans`, `IBM Plex Mono`, plus `Noto Sans` for Devanagari, Telugu, Tamil, Kannada, and Malayalam), 60-30-10 cool-slate neutral palette, flat single-elevation panels, zero-pill metadata discipline, and full responsive support (`360px`–`1920px`).
- **Complete 8-Module Architecture:** Overview, Live Agent, Agent Configuration, Leads & Conversations, Evaluation Lab (with 7 multilingual starter scenarios & per-language pass-rate rollups), Analytics, Integrations, and Settings.
- **Server-Side Gemini AI Engine (`@google/genai`):** Single-pass multilingual structured JSON qualification turns, lead field extraction, objection recognition, conversation summarization, and multi-turn Evaluation Lab grading with bounded retries and rate limiting.
- **Mandatory Financial & Privacy Guardrails:** Dual-layer prompt + deterministic server-side validator blocking loan approvals, eligibility guarantees, unverified APR/fee quotes, human impersonation, and credential/OTP collection, with immediate multilingual opt-out enforcement across all 6 languages.
- **Cloud Firestore Persistence & Netlify Compatibility:** Provisioned Firebase Firestore + Google Auth with hardened Eight-Pillar security rules deployed and verified via ESLint and Vitest (28/28 automated tests passing), plus `netlify.toml` and `netlify/functions/api.ts` prepared for staging deployment.
- **Transparent Roadmap Labeling:** Future MyMark ecosystem connectors (MyMark ERP, MyMark RevOps, MyMark ProcureIQ, MyMark SalesOps IQ) are clearly labeled as Planned / Not Connected.

## Known Limitations & Pre-GA Gates
- Personal-loan flows remain strictly simulated demonstrations with no live lender or credit bureau connectivity.
- Voice input/output is not included in `0.9.0`; the backend request envelope is voice-ready for a future release.
- Session Preview mode stores records in browser memory until the operator signs in with Google.
- Release candidate `0.9.0` is **Ready for Staging**; external Netlify live deployment and independent human native-speaker review across all 6 languages (≥90% threshold) are required before promoting to `1.0.0` GA.
