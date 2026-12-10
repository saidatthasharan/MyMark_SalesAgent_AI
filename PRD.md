# Product Requirements Document (PRD) — MyMark Sales Agent AI

**Product:** MyMark Sales Agent AI  
**Product Family:** MyMark SalesOps IQ  
**Release Version:** 0.9.0 (Release Candidate)

## 1. Product Vision
Provide revenue and sales operations teams with a controlled, auditable AI sales qualification assistant that engages inbound prospects, extracts structured qualification fields, recognizes intents and objections, enforces mandatory financial safety guardrails, initiates human handoffs cleanly, and produces real operational analytics.

## 2. Target Users
- **Sales Operations Managers** — Configure agent identity, qualification scripts, escalation rules, and monitor funnel analytics.
- **Compliance & QA Leads** — Run automated multi-turn safety evaluations in Evaluation Lab and inspect immutable audit logs.
- **Sales Specialists** — Review escalated conversations, structured summaries, and pending follow-ups in Leads & Conversations.

## 3. Core Functional Scope (Implemented)
- **Conversational Qualification (Live Agent):** Session initialization/reset, multi-turn context retention, structured field extraction (`requestedAmount`, `purpose`, `employmentType`, `monthlyIncomeBand`, `timeline`, `preferredContact`), objection detection, human handoff, and summary generation.
- **Explicit Demo Separation:** Live Gemini inference is clearly distinguished from the optional Deterministic Demo mode so offline simulation is never disguised as live AI.
- **Mandatory Financial & Privacy Guardrails:** Simulated personal-loan scope disclosure; strict bans on loan approval claims, eligibility guarantees, invented APRs/fees, human impersonation, and credential/OTP collection; immediate opt-out enforcement with terminal state locking.
- **Persistent Multi-Module Workspace:** Cloud Firestore persistence isolated per authenticated operator, plus a clearly labeled non-persistent session preview mode prior to sign-in.

## 4. Non-Goals / Roadmap (Not Connected in 0.9.0)
- Live credit bureau or lender underwriting connections.
- Operational connectors to MyMark ERP, MyMark RevOps, MyMark ProcureIQ, and the broader MyMark SalesOps IQ suite bus (documented transparently as Planned in Integrations).
