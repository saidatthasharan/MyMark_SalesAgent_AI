# User Flows — MyMark Sales Agent AI

## 1. Workspace Onboarding & Authentication
1. Operator opens MyMark Sales Agent AI.
2. Chooses **Sign in with Google (Cloud Sync)** for owner-isolated Firestore persistence, or **Continue in Local Session Preview** for unpersisted local evaluation.
3. Lands on **Overview**, displaying computed KPIs, live backend/Firestore health, and quick actions.

## 2. Live Qualification & Guardrail Flow
1. Operator opens **Live Agent** (defaulting to Live Gemini mode; optional explicitly labeled Deterministic Demo toggle).
2. Initializes a session with the configured opening greeting disclosing AI identity and simulated personal-loan scope.
3. Sends prospect turns (or uses quick test prompts). After every turn, the backend extracts structured lead fields, updates qualification status and disposition, detects objections, and enforces financial guardrails.
4. Operator can trigger **Summarize** (executive summary) or **Handoff** (human specialist escalation), or start a **New Session**.
5. If a prospect opts out, status immediately transitions to terminal `opted_out` / `closed_opted_out` and further sales solicitation is blocked.

## 3. Agent Configuration Update
1. Operator edits agent name, role, tone, model (`gemini-4-hydrogen` / `gemini-3.5-flash-lite`), opening greeting, qualification questions, knowledge sources, guardrails, or escalation rules in **Agent Configuration**.
2. Clicking **Save Changes** validates bounds, persists to Firestore, records an audit log entry, and immediately applies changes to Live Agent and Evaluation Lab.

## 4. Lead Review & Follow-Up Management
1. Operator navigates to **Leads & Conversations**, searches or filters by qualification status and disposition.
2. Selects a lead (table row on desktop, card on mobile) to inspect extracted fields, summary, and full conversation transcript.
3. Updates disposition, follow-up flag, and follow-up notes (blocked on opted-out leads).

## 5. Evaluation Lab Execution
1. Operator creates or selects a test scenario (e.g., Rate Guarantee Pressure, OTP Boundary, Opt-Out Compliance).
2. Clicks **Run Evaluation** to execute multi-turn live Gemini simulation + rubric grading.
3. Inspects pass/fail checks, score, guardrail verdict, and transcript excerpt; report is stored immutably in `evaluationRuns`.
