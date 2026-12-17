# MyMark Conversation Intelligence — Post-Audit Technical Assessment

**Document Type:** Read-Only Source-Code Investigation & Remediation Plan  
**Product:** MyMark Conversation Intelligence (`version: 2.1.0-ci`)  
**Target Repository:** `saidatthasharan/MyMark_SalesAgent_AI` (local working directory audited on 11 December 2026)  
**Scope Constraint:** Investigation and remediation planning only. Zero application source files, tests, environment files, rules, or database records were modified.

---

## 1. Executive Summary

A complete, line-by-line source-code investigation was conducted across the server engines (`server/`), API handlers, connector adapters, persistence layer, Firestore security rules, client state/label helpers (`src/lib/`, `src/context/`), UI modules (`src/pages/ci/`), and all 9 existing test suites (`tests/`, `firestore.rules.test.ts`).

**Every core anomaly observed in the 11 December 2026 browser audit is confirmed and proven in source code.** None are transient UI glitches; they stem from concrete gaps across five areas:

1. **Intelligence & Business-Rule Correctness (High Severity):** The backend policy engine (`server/policyEngine.ts`) *correctly* computes `slaBreachedConfirmed = true` for an 11-hour delay against a 4-hour SLA, yet both `requiresHumanReview` (`policyEngine.ts:497`) and the Business Rules outcome renderer (`src/pages/ci/CiPoliciesPage.tsx:306-315`) ignore `slaBreachedConfirmed`, falsely labeling a confirmed SLA breach as **"Followed"** with **"Review Needed: No"**. Similarly, `server/intelligenceEngine.ts` hardcodes customer-demanded deadlines as `promisedBy: 'customer'` (`intelligenceEngine.ts:316`), attaches the same first 5 evidence IDs to every proposed action (`intelligenceEngine.ts:792`), lacks a structured risk-extraction model (causing an explicit renewal threat and 11-hour SSO outage to report **"No blockers detected"** in Step 5), and pairs unrelated KPIs (`missedCommitmentsCount` vs `policyGapCount`) in a single metric card (`CiPulsePage.tsx:96-101`).
2. **Status & Dashboard Aggregation Mismatch (High Severity):** Backend triage (`requiresHumanTriage`) does not trigger on verified SLA breaches or urgent renewal risk, leaving `processingStatus = 'analysed'` while `reviewStatus = 'pending_review'`. The UI then labels the conversation **"Ready for review"** (`src/lib/businessLabels.ts:68`), while Overview's **"Conversations requiring review"** KPI (`CiOverviewPage.tsx:52`) counts only `key === 'review_required'` (`businessLabels.ts:71-73`), producing a visible `0` vs `"Ready for review"` contradiction.
3. **Persistence & Session Volatility (Critical Operational Risk):** Although Firebase client SDK (`src/lib/firebase.ts`) and multi-tenant Firestore security rules (`firestore.rules:419-540`) exist in the repository, the active Conversation Intelligence server uses a 100% volatile in-memory `Map` (`server/repositories/ciRepository.ts:46`), along with volatile in-memory tenant memberships (`server/auth.ts:155`), webhook replay caches/ephemeral secrets (`server/security.ts:55-70`), and sandbox CRM/ResolveIQ state. In addition, Sandbox Preview mode is stored only in React state (`src/context/CiContext.tsx:148`), causing immediate logout on browser reload.
4. **Misleading Integration Status & Unverified Model Reporting (High Trust Risk):** `Verified HMAC Webhook Gateway` is hardcoded as `status: 'connected'` (`server/connectors/sandboxCrmErp.ts:554`) with a fabricated `lastCheckedAt: now` on every request, even when `WEBHOOK_SIGNING_SECRET` is unset and an unreachable random secret is generated in RAM (`server/security.ts:69-70`). Likewise, `/api/health` (`server.ts:126`) statically reports `defaultModel: 'gemini-4-hydrogen'` (verified live via `GET /api/health`), while `server/intelligenceEngine.ts:584-615` silently swallows errors from `gemini-4-hydrogen` inside an empty `catch {}` block and falls back to `gemini-2.5-flash` (or `deterministic-grounded-ci-v2`).
5. **Multilingual & Business-Readability Gaps (Medium–High Usability Risk):** `server/ingestion.ts:259-289` never populates `translationText` or `normalizedText` on transcript segments (making the UI's English translation display in `CiIntelligencePage.tsx:610-614` dead code). Raw Hinglish/Tenglish transcripts, snake_case issue category slugs, uppercase urgency tags, and technical audit log strings leak directly into executive summaries, recurring concern lists, and activity feeds.

---

## 2. Finding-by-Finding Source-Code Verification

### 2.1 Intelligence Correctness

#### Finding 1.1 — 11-hour delay against a 4-hour SLA marked `"Followed"` with `"Review Needed: No"`
- **Browser audit observation:** On the Business Rules & Guidelines view (`Recent Rule Checks Across Conversations`), the Enterprise SaaS SSO outage conversation (`SUB-SAAS-2026-7710`, 11 hours elapsed vs 4-hour SLA) displays Outcome = **`Followed`** and Review Needed = **`No`**.
- **Source-code evidence:**
  - `server/connectors/sandboxCrmErp.ts:178-190`: ERP record `SUB-SAAS-2026-7710` explicitly defines `promisedSlaHours: 4`, `elapsedHours: 11`, `slaBreached: true`.
  - `server/policyEngine.ts:482-487`: `evaluatePoliciesForInteraction()` **correctly computes** `slaBreachedConfirmed = true` and `slaTargetHours = 4`.
  - `server/policyEngine.ts:497`: `const requiresHumanReview = conflicts.length > 0 || policyGapDetected;` — omits `slaBreachedConfirmed`.
  - `src/pages/ci/CiPoliciesPage.tsx:49-59`: `recentRuleChecks` maps `appliedRules`, `conflicts`, `policyGap`, and `requiresReview`, but **never copies `evalRes.slaBreachedConfirmed` or `evalRes.slaTargetHours`**.
  - `src/pages/ci/CiPoliciesPage.tsx:305-316`: The **Outcome** cell checks only `row.conflicts.length > 0` → `rule conflict`, else `row.policyGap` → `Guideline missing`, else renders `<StatusText tone="ok" label="Followed" />`.
- **Root cause:** **Proven — Incorrect business logic + missing validation between `policyEngine.ts` and `CiPoliciesPage.tsx`.** Policy matching ("a policy document exists and does not conflict") was conflated with policy compliance ("the SLA target in that policy was met").
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:**
  1. Add a first-class compliance outcome enum on `PolicyEvaluationResult` (`complianceStatus: 'compliant' | 'sla_breached' | 'conflict_detected' | 'policy_gap'`), setting `'sla_breached'` whenever `slaBreachedConfirmed === true` (and escalating `requiresHumanReview` to `true` on confirmed SLA breaches).
  2. Update `CiPoliciesPage.tsx` (`recentRuleChecks` and Outcome column) to render **`SLA breached (11h vs 4h target)`** (`tone="error"`) when `slaBreachedConfirmed` is true, and show **`Yes — SLA breached`** in `Review Needed`.
- **Regression test required:** Assert that an interaction with `elapsedHours > slaTargetHours` produces `policyEvaluation.slaBreachedConfirmed === true`, `policyEvaluation.complianceStatus === 'sla_breached'`, `policyEvaluation.requiresHumanReview === true`, and never renders `"Followed"` in the rule-check table.

---

#### Finding 1.2 — Conversation reports `"No blockers detected"` despite an explicit renewal threat and 11-hour production outage
- **Browser audit observation:** In Conversation Insights Step 5 (**"5. What needs attention?"**), the Enterprise SaaS SSO outage conversation containing `"240 engineers blocked hain. Urgent fix chahiye by today EOD, warna renewal risk hoga."` displays the green confirmation: **`No blockers detected — customer details and active rules look consistent.`**
- **Source-code evidence:**
  - `server/ciHandlers.ts:349`: Demo transcript explicitly states `"SAML login broken hai aur 11 hours ho gaye — 240 engineers blocked hain. Urgent fix chahiye by today EOD, warna renewal risk hoga."`
  - `server/intelligenceEngine.ts:267-268`: `escalationPattern` regex (`/\b(escalat|manager|supervisor|vp|ceo|executive|cancel|switch vendor|regulator|legal|audit|immediately|urgent|asap|today)\b/i`) does **not** include `renewal`, `churn`, `warna`, `risk`, `competitor`, or `reconsider`.
  - `server/industryPresets.ts:284-288`: Tenant preset defines `escalationRules` (`esc_saas_churn`: *"Explicit renewal risk or vendor replacement mention"*), yet a codebase-wide inspection confirms **`tenantConfig.escalationRules` is never read or evaluated** anywhere in `server/intelligenceEngine.ts`, `server/classificationService.ts`, or `server/policyEngine.ts` (dead configuration).
  - `src/types/ci.ts:527-574`: `InteractionAnalysis` has **no `identifiedRisks` / `retentionRiskSignals` field** (unlike the separate unused MCI analyzer in `server/mciAnalyzer.ts:223-227`).
  - `src/pages/ci/CiIntelligencePage.tsx:65-114` and `466-469`: `attentionItems` checks **only** 6 technical/integrity flags: unmatched customer ID, policy conflicts, policy gaps, ambiguous category, low ASR confidence, and prompt injection. It completely ignores `policyEvaluation.slaBreachedConfirmed`, `urgency === 'urgent'`, `sentiment.label === 'negative'`, `commitments` with `status === 'breached_verified'`, `escalationSignals`, and renewal/commercial risk. When those 6 integrity checks pass, line 468 prints `"No blockers detected — customer details and active rules look consistent."`
- **Root cause:** **Proven — Missing risk-detection logic + dead `escalationRules` config + overly narrow UI `attentionItems` logic.** Step 5 checks only *pipeline integrity blockers*, not *business/operational/commercial risks*, while presenting the absence of integrity blockers as *"No blockers detected"*.
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:**
  1. Add an evidence-backed `identifiedRisks: IdentifiedRisk[]` array to `InteractionAnalysis` evaluated in `server/intelligenceEngine.ts` using `tenantConfig.escalationRules`, `policyEvaluation.slaBreachedConfirmed`, multilingual churn/renewal/outage patterns, and breached commitments.
  2. Update `CiIntelligencePage.tsx` Step 5 to surface both **Business & Operational Risks** (SLA breaches, renewal/churn threats, urgent production incidents, breached commitments) and **Data/Rule Checks** (identity verification, policy conflicts), and never display `"No blockers detected"` when any risk or SLA breach exists.
- **Regression test required:** Ingest the Enterprise SaaS Hinglish transcript (`warna renewal risk hoga` + 11h/4h SLA breach) and assert `analysis.identifiedRisks` contains both a `sla_breach` risk and a `renewal_churn_risk` risk with verified `evidenceId`s, and Step 5 renders active attention items rather than `"No blockers detected"`.

---

#### Finding 1.3 — Customer requests classified as customer commitments (`Promised by the customer`)
- **Browser audit observation:** In Conversation Insights Step 4 (**"4. What commitments were made?"**), when the customer says `"Urgent fix chahiye by today EOD"`, the item `"Customer requested resolution/update (by today EOD)"` is labeled **`Promised by the customer`**.
- **Source-code evidence:**
  - `server/intelligenceEngine.ts:311-323`: Inside `extractDimensionsAndCommitments()`, for `seg.speaker === 'customer'`, whenever `deadlinePattern` matches, it creates a `CommitmentItem` with:
    - `description: "Customer requested resolution/update (${deadlineMatch[0]})"` (line 315)
    - **`promisedBy: 'customer'`** (line 316 — hardcoded!)
    - `ownerName: interaction.correlation.crmRecord?.accountOwner` (line 317 — paradoxically assigning the *company* account owner while marking `promisedBy: 'customer'`)
  - `src/pages/ci/CiIntelligencePage.tsx:437-440`: Renders `Promised by {c.promisedBy === 'company' ? 'your team' : 'the customer'}` directly from `c.promisedBy`.
- **Root cause:** **Proven — Incorrect business logic and data-model conflation.** `CommitmentItem.promisedBy` (`'company' | 'customer'`, `src/types/ci.ts:397`) conflates *who spoke the sentence* (`customer`) with *who bears the delivery obligation* (`company`). A customer requesting a fix by EOD is a **customer-requested deadline / vendor obligation**, not a promise made by the customer.
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:**
  1. Extend `CommitmentItem` in `src/types/ci.ts` with `commitmentType: 'company_promise' | 'customer_requested_deadline' | 'customer_promise' | 'sla_obligation'` (while keeping `promisedBy: 'company' | 'customer' | 'unconfirmed_request'` or clearly separating `requestedBy` vs `obligatedParty`).
  2. In `intelligenceEngine.ts:311-323`, classify customer deadline demands (`need/want/chahiye/fix ... by EOD`) as `commitmentType: 'customer_requested_deadline'` with `obligatedParty: 'company'`, reserving `customer_promise` only for statements where the customer commits to perform an action (e.g., *"I will send the updated certificate by Friday"*).
  3. Update `CiIntelligencePage.tsx:437-440` to display **`Requested by customer (for your team)`** vs **`Promised by your team`** vs **`Promised by customer`**.
- **Regression test required:** Verify `"Urgent fix chahiye by today EOD"` is never tagged `promisedBy: 'customer'` as a customer promise, whereas `"I will send the PO document by Friday"` is tagged as a customer action commitment.

---

#### Finding 1.4 — Same evidence quote reused across multiple recommended actions
- **Browser audit observation:** On the **Recommended Actions** screen, multiple distinct actions (Internal Summary, Route to Engineering, Publish to MyMark CRM, Send to MyMark ResolveIQ, and even Blocked Restricted Actions) all display the exact same supporting evidence quote.
- **Source-code evidence:**
  - `server/intelligenceEngine.ts:792`: `const evidenceIds = evidenceIndex.slice(0, 5).map((e) => e.evidenceId);` — one identical array is assigned verbatim to **every** `ProposedAction` created in lines `822`, `854`, `892`, `931`, `975`, `1013`, and `1056`.
  - `src/pages/ci/CiActionsPage.tsx:191-193` and `268-270`: Filters `analysis.evidenceReferences` by `action.evidenceIds.includes(ev.evidenceId)` and renders **only `supportingQuotes[0].quote`** — which is always `evidenceIndex[0]` (`EV-SEG_001`, the first transcript segment) across every single action card!
- **Root cause:** **Proven — Generic evidence-attachment shortcut in `intelligenceEngine.ts:792` compounded by first-item-only rendering in `CiActionsPage.tsx:269`.**
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:**
  1. Introduce an `selectEvidenceForAction(actionType, evidenceIndex, context)` helper in `server/intelligenceEngine.ts` that maps each action to its specific causal evidence:
     - `handoff_resolveiq_issue` / `create_sandbox_crm_case`: ERP SLA breach record (`EV-ERP-*`) + customer pain/escalation segment + applied SLA policy (`EV-POL-*`).
     - `publish_crm_activity`: CRM verified identity record (`EV-CRM-*`) + primary customer intent/renewal risk segment.
     - `assign_review_queue`: conflicting policy clauses (`EV-POL-*`) or ambiguous correlation record.
     - `restricted_financial`: the exact transcript segment mentioning refund/credit/approval + the restricting policy clause.
  2. In `CiActionsPage.tsx:262-272`, display the action's primary causal evidence plus an expandable count/list if multiple distinct excerpts support the action.
- **Regression test required:** Assert that for an interaction generating CRM publication + ResolveIQ handoff + restricted action, each action's `evidenceIds[0]` (primary evidence) is contextually matched to that action type rather than all actions sharing an identical `evidenceIndex.slice(0, 5)` array.

---

#### Finding 1.5 — Dashboard review count disagrees with conversation status
- **Browser audit observation:** On **Overview**, **"Conversations requiring review"** displays **`0`**, yet the analysed Enterprise SaaS conversation in **Recent Customer Conversations** / **Customer Conversations** shows status **`Ready for review`** (and has an active SLA breach and pending human review).
- **Source-code evidence:**
  - `server/intelligenceEngine.ts:686-693`: `requiresHumanTriage` is `true` only for `unverified/ambiguous correlation`, `policyConflict`, `policyGap`, `isAmbiguousCategory`, or `avgConfidence < 0.75`. It is **`false`** for verified-ID urgent SLA breaches and renewal threats.
  - `server/ciStore.ts:538-540`: Sets `interaction.processingStatus = analysis.routingDecision.requiresHumanTriage ? 'awaiting_review' : 'analysed'`. Meanwhile `interaction.reviewStatus` defaults to `'pending_review'` (`server/ingestion.ts:374`).
  - `src/lib/businessLabels.ts:45-73`: `getBusinessConversationStatus()` maps `processingStatus === 'analysed'` + `reviewStatus === 'pending_review'` to `{ key: 'ready_for_review', label: 'Ready for review' }` (line 68), while mapping `processingStatus === 'needs_review' | 'awaiting_review'` OR `reviewStatus === 'escalated'` OR unmatched correlation to `{ key: 'review_required', label: 'Review required' }` (lines 60-67).
  - `src/lib/businessLabels.ts:71-73`: `isConversationNeedingReview()` returns `key === 'review_required'` **only** — excluding `'ready_for_review'`.
  - `src/pages/ci/CiOverviewPage.tsx:52, 224-230` and `src/App.tsx:107`: Both the Overview KPI card (`Conversations requiring review`) and the sidebar badge count ONLY `isConversationNeedingReview(i)` (`review_required`), NOT conversations awaiting review (`ready_for_review`), and NOT conversations with SLA breaches or high/urgent risks.
- **Root cause:** **Proven — Inconsistent status taxonomy and aggregation logic between backend (`processingStatus` vs `reviewStatus`) and frontend (`review_required` vs `ready_for_review`), amplified by `requiresHumanTriage` ignoring SLA breaches and renewal risk.**
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:**
  1. Elevate `requiresHumanTriage` (and `processingStatus = 'awaiting_review'`) whenever `policyEvaluation.slaBreachedConfirmed`, `identifiedRisks` has any `high`/`critical` risk, or `requiresHumanReview` is true.
  2. Establish one canonical server-derived `reviewQueueState` (`'needs_immediate_review' | 'ready_for_review' | 'reviewed' | 'escalated'`) used identically by Overview KPIs, sidebar badges, Inbox filters, and Conversation Insights header so counts and row statuses can never drift.
  3. Clarify Overview KPI copy if two distinct buckets remain (e.g., *"Conversations awaiting review"* = `review_required + ready_for_review`, or explicitly separate *"Urgent review required"* vs *"Ready for review"*).
- **Regression test required:** Assert that for every state transition (ingested → analysed with SLA breach → marked reviewed), the Overview review counter, sidebar badge, and Inbox filtered row count match identically.

---

#### Finding 1.6 — `"Missed commitments"` metric has contradictory supporting text
- **Browser audit observation:** On **Customer Feedback Trends**, the **`Missed commitments`** metric card displays a count (e.g., `1`) paired with supporting text **`0 conversations had missing business rules`**, which contradicts the headline metric and confuses business readers.
- **Source-code evidence:**
  - `server/ciStore.ts:969-974`: Computes two completely independent counters in `computeCustomerPulse()`:
    - `missedCommitmentsCount`: count of `commitments` where `status === 'breached_verified'` (line 970)
    - `policyGapCount`: count of analyses where `policyEvaluation.policyGapDetected === true` (line 973)
  - `src/pages/ci/CiPulsePage.tsx:96-101`:
    ```tsx
    <MetricTile
      label="Missed commitments"
      value={pulse.missedCommitmentsCount}
      subtext={`${pulse.policyGapCount} conversation${pulse.policyGapCount === 1 ? '' : 's'} had missing business rules`}
      tone={pulse.missedCommitmentsCount > 0 ? 'warn' : 'ok'}
    />
    ```
- **Root cause:** **Proven — Presentation/data-binding bug in `CiPulsePage.tsx:96-101`.** An unrelated metric (`policyGapCount`) was placed as the explanatory subtext of `missedCommitmentsCount`.
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:** Replace the subtext on `Missed commitments` with directly related context computed from commitments (e.g., `Confirmed overdue targets across ${breachedConversationsCount} conversation(s)` or `${openCommitmentsCount} open follow-up commitment(s) tracked`), and surface `policyGapCount` in a separate governance indicator or only when `policyGapCount > 0`.
- **Regression test required:** Assert the `Missed commitments` tile subtext describes verified overdue commitments/SLA breaches and never references `policyGapCount`.

---

### 2.2 Risk Identification Architecture

#### Finding 2.1 — Active CI intelligence engine has no unified risk model; `TenantConfig.escalationRules` is dead config; concern aggregation fails to group recurring issues
- **Browser audit observation:** Severe business risks (explicit renewal threat, 240 engineers blocked, 11-hour SSO outage exceeding 4-hour SLA) are not surfaced as structured risks or blockers.
- **Source-code evidence:**
  - `src/types/ci.ts:527-574`: `InteractionAnalysis` contains `painPoints`, `escalationSignals`, `dissatisfactionIndicators`, `commitments`, and `policyEvaluation`, but **no `identifiedRisks` array or risk severity/category schema**.
  - `server/intelligenceEngine.ts:263-356`:
    - **SLA breaches:** Only detected via ERP record (`erp.slaBreached` / `policyEngine.ts:482-487`); transcript-stated delays without a matched ERP record produce no SLA-risk signal.
    - **Renewal / churn threats:** Not matched by `escalationPattern` (line 268) or `dissatisfactionPattern` (line 270). By contrast, a separate legacy/parallel module `server/mciAnalyzer.ts:223-227` *does* define `retentionRiskSignals` matching `renewal|cancel|competitor|reconsider`, proving risk extraction existed in an earlier product variant (`MCI`) but was never ported into the active CI engine (`server/intelligenceEngine.ts`).
    - **Overdue spoken commitments:** Agent promises (`cmt_agent_*`, lines 325-337) never parse or track due timestamps, so only ERP breaches become `breached_verified`.
    - **Customer-impacting incidents / blast radius:** No extraction for production outage severity or impacted-user counts (e.g., `"240 engineers blocked"`).
  - `server/industryPresets.ts:284-288` (and other presets): `escalationRules` (`esc_saas_churn`, `esc_saas_p1`, etc.) are populated in `TenantConfig` and returned in `/workspace`, but **zero server files execute or match against `tenantConfig.escalationRules`**.
  - `server/ciStore.ts:977-984`: `emergingConcerns` aggregates by exact string key `\`${anl.issueCategory}: ${anl.painPoints[0].text.slice(0, 72)}\``. Because every conversation has distinct raw transcript wording, repeated concerns across customers almost never collide (`count` remains `1` per transcript), defeating recurrence detection.
- **Root cause:** **Proven — Architectural omission during the CI product evolution.** Risk detection was left split between ERP SLA flags, narrow keyword regexes, and unused preset configuration.
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:** Introduce a single, evidence-backed `IdentifiedRisk[]` structure inside `InteractionAnalysis` (see Section 6.1) evaluated inside `server/intelligenceEngine.ts` (never creating a separate duplicate risk platform), activate `tenantConfig.escalationRules`, and normalize `emergingConcerns` by `(issueCategory, normalizedConcernTheme)` plus customer-level repeat-issue detection via `ciStore`.
- **Regression test required:** Unit + E2E tests covering all 6 risk classes (SLA breach, renewal/churn threat in English & Hinglish/Tenglish, overdue commitment, production outage incident, repeated unresolved concern across ≥2 interactions for the same customer, and compliance/PII risk).

---

### 2.3 Persistence & Session Reliability

#### Finding 3.1 — Page reload logs out Sandbox Preview users; server restart erases all workspace data, tenant memberships, and webhook secrets
- **Browser audit observation:** Reloading the browser returns a Sandbox Preview user to the sign-in gate, and any server restart wipes all ingested conversations, analyses, actions, policies, handoffs, and audit logs.
- **Source-code evidence:**
  - **Client session loss on browser reload (`src/context/CiContext.tsx:148`):** `const [sandboxPreviewActive, setSandboxPreviewActive] = useState(false);` — pure ephemeral React state with zero `sessionStorage` or `localStorage` persistence. On page refresh, `sandboxPreviewActive` resets to `false`, triggering `showEntryGate = true` (`src/App.tsx:114`). (Firebase Google sign-in persists in IndexedDB via Firebase Auth SDK, `src/lib/firebase.ts:12`, so only Firebase-authenticated sessions survive browser reload.)
  - **Server volatile RAM storage (`server/repositories/ciRepository.ts:45-81`, `server/ciStore.ts:189, 218`):** `ConversationIntelligenceStore` defaults to `InMemoryCiRepository`, backed by `private tenants = new Map<string, TenantWorkspaceRecords>()` (`ciRepository.ts:46`). Every server restart discards 100% of tenant records.
  - **Four additional hidden in-memory singletons lost on restart:**
    1. `server/auth.ts:155`: `tenantMembershipStore = new Map<string, TenantMember>()` (all registered tenant members reset on restart).
    2. `server/security.ts:55, 70`: `seenWebhookSignatures` replay cache and `ephemeralWebhookSecret` (webhook secret rotates randomly on restart if env var unset).
    3. `server/connectors/sandboxCrmErp.ts:262-264`: `openCases` map resets to seed state.
    4. `server/connectors/crmAdapter.ts:103` & `server/connectors/resolveIqAdapter.ts:78-80`: `publishedActivities` and `handoffRecords` arrays live in process RAM.
  - **Unused Firestore provisioning + rules schema mismatch:**
    - `firebase-applet-config.json:1-12` configures Firestore project `company-shade-883b3` / database `ai-studio-74904cbb-8547-486e-a0b4-a9cb6f8ba2e3`.
    - `src/lib/workspaceRepository.ts:1-572` uses client Firestore SDK, **but only for the legacy Sales Agent collections** (`users`, `agentConfigs`, `conversations`, `evaluationScenarios`, `evaluationRuns`, `auditLogs`) — it is **not imported anywhere by the active CI app**.
    - `package.json:16-32`: Contains client `"firebase": "^13.5.0"`, but does **not** include `firebase-admin`, `pg`, or `drizzle-orm` for server-side database writes.
    - `server/repositories/ciRepository.ts:31-38`: Interface methods (`getTenantRecords`, `setTenantRecords`, `deleteTenantRecords`) are **synchronous**, which blocks direct plug-in of async Firestore/SQL repositories without refactoring `ciStore.ts` callers to `async`.
    - **Critical hidden bug in `firestore.rules:511`:** The `/tenants/{tenantId}/actions/{actionId}` rule checks `incoming().approvalState == 'blocked_restricted'`, whereas `src/types/ci.ts:484, 493` and `server/intelligenceEngine.ts:1034, 1044` write `approvalState: 'blocked'` and `status: 'blocked_restricted'`. Enabling Firestore writes against current rules would fail with `PERMISSION_DENIED` on restricted actions!
  - **Cross-tenant sandbox leak (`server/connectors/crmAdapter.ts:105`, `server/ciStore.ts:234`):** `SandboxMyMarkCrmAdapter.findCustomerByVerifiedId(_tenantId, claims)` ignores `_tenantId`, and `ciStore.resetTenant()` calls global `sandboxCrmErpConnector.resetSandbox()`, resetting sandbox CRM cases across *all* tenants.
- **Root cause:** **Proven — Unpersisted client sandbox flag + synchronous in-memory server repository + unmigrated Firestore/DB backend.**
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:**
  1. Immediately persist `sandboxPreviewActive` (with short TTL or `sessionStorage`) in `CiContext.tsx` so browser refreshes preserve the active sandbox session while preserving explicit Sign Out clearing.
  2. Refactor `CiRepository` (`server/repositories/ciRepository.ts`) to an `async` repository contract and implement a durable server-side adapter (Firestore via `firebase-admin` / Firestore REST with verified service credentials, OR Cloud SQL PostgreSQL via Drizzle — see Section 6.2), migrating `ciStore`, `tenantMembershipStore`, handoffs, and webhook replay state.
  3. Fix the `firestore.rules:511` mismatch (`approvalState == 'blocked'` + `status == 'blocked_restricted'`) before any rules deployment, and namespace sandbox CRM records by `tenantId`.
- **Regression test required:** Persistence round-trip test verifying interactions, analyses, action approvals, policies, and audit logs survive store re-instantiation (simulated server restart), plus a UI/state test confirming session survival across reload and clean teardown on Sign Out.

---

### 2.4 Integration Verification (Webhook Gateway, CRM, ResolveIQ, Health)

#### Finding 4.1 — `"Verified HMAC Webhook Gateway"` is hardcoded as `"Connected"` without secret configuration or delivery verification
- **Browser audit observation:** On **Connected Business Systems**, **`Verified HMAC Webhook Gateway`** displays status **`Connected`** with a fresh `"Last checked"` timestamp, even though no `WEBHOOK_SIGNING_SECRET` has been configured and no live webhook has been tested.
- **Source-code evidence:**
  - `server/connectors/sandboxCrmErp.ts:550-570`: Inside `getAllConnectorConfigs()`, `conn_hmac_webhook_gateway` **hardcodes `status: 'connected'`** (line 554) and **`lastCheckedAt: now`** (line 567, regenerating `new Date().toISOString()` on every `GET /api/ci/workspace` call!).
  - `server/security.ts:58-70`: `getWebhookSigningSecret()` checks `process.env.WEBHOOK_SIGNING_SECRET`, and if unset or still equal to placeholder `'MY_WEBHOOK_SIGNING_SECRET'` (`.env.example:7`), silently generates a random in-memory `ephemeralWebhookSecret = crypto.randomBytes(32).toString('hex')` that is never disclosed to external callers and changes on every restart — meaning **no external caller can ever verify a signature** when unconfigured!
  - `server/industryPresets.ts:923`: `createDefaultTenantConfig()` hardcodes `webhookSecretConfigured: true` regardless of actual environment state.
  - `src/pages/ci/CiIntegrationsPage.tsx:118`: The page banner explicitly promises: *"MyMark only marks a system as Connected after a live connection is configured and verified."* — directly contradicted by `conn_hmac_webhook_gateway`!
  - **HMAC verification itself (`server/security.ts:72-160`, `server.ts:109-111`, `server/ciHandlers.ts:80-112`):** The cryptographic verifier is well-implemented (`express.json` `verify` hook captures `req.rawBody`; HMAC-SHA256 over `"${timestampSec}.${rawBody}"`; `crypto.timingSafeEqual`; ±300s timestamp window; replay cache). One minor header inconsistency exists: `sandboxCrmErp.ts:564` documents `x-mymark-tenant`, while `ciHandlers.ts:86-87` accepts `x-mymark-tenant-id` or `x-mymark-tenant`.
  - **CRM & ResolveIQ boundaries (`server/connectors/crmAdapter.ts`, `resolveIqAdapter.ts`, `sandboxCrmErp.ts:461-549`):** Clean adapter interfaces exist; `conn_mymark_crm` (line 467) and `conn_mymark_resolveiq` (line 492) are honestly marked `configuration_required`, and `conn_sandbox_crm` (line 517) is marked `sandbox`. However, `lastCheckedAt: now` is still synthesized on every call (lines 482, 507, 526) instead of recording an actual verification check.
- **Root cause:** **Proven — Hardcoded connector status, fabricated `lastCheckedAt` timestamps, and silent ephemeral secret fallback.**
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:**
  1. Add `isWebhookSigningSecretConfigured(): boolean` in `server/security.ts` (true only when `process.env.WEBHOOK_SIGNING_SECRET` is a non-placeholder secret ≥ 24 chars). In production (`NODE_ENV === 'production'`), fail closed rather than generating an unreachable ephemeral secret.
  2. Derive `conn_hmac_webhook_gateway.status` dynamically: `'configuration_required'` when no secret is configured, `'sandbox'` (or `'configured_unverified'`) when configured but zero external verified webhooks have succeeded, and `'connected'` **only** after a verified delivery or explicit signed test succeeds (persisting actual `lastVerifiedDeliveryAt` instead of `new Date().toISOString()`).
  3. Set `tenantConfig.webhookSecretConfigured` dynamically from `isWebhookSigningSecretConfigured()`, and only populate `lastCheckedAt` when a real health probe or delivery occurs.
- **Regression test required:** Assert that when `WEBHOOK_SIGNING_SECRET` is unset or `'MY_WEBHOOK_SIGNING_SECRET'`, `conn_hmac_webhook_gateway.status` is `'configuration_required'` (never `'connected'`) and `tenantConfig.webhookSecretConfigured` is `false`; and after configuring a valid secret and passing a signed webhook delivery, status transitions to `'connected'` with a real `lastVerifiedAt` timestamp.

---

### 2.5 Model Configuration

#### Finding 5.1 — `/api/health` statically reports `gemini-4-hydrogen` while conversation records show `gemini-2.5-flash` (or deterministic fallback)
- **Browser audit observation:** The health endpoint reports `defaultModel: "gemini-4-hydrogen"`, whereas analysed conversation records (`Advanced technical details → Analysis Engine`) report `gemini-2.5-flash` (or `deterministic-grounded-ci-v2`).
- **Source-code evidence:**
  - **Live verification on local server (`GET http://127.0.0.1:3000/api/health`):** Returned `"geminiConfigured": true, "defaultModel": "gemini-4-hydrogen"`.
  - `server.ts:126`: `defaultModel: 'gemini-4-hydrogen'` is **hardcoded** in `/api/health`. It reads no environment variable, performs no model probe, and has zero awareness of fallback execution.
  - `server/intelligenceEngine.ts:30-31`: Hardcodes `GEMINI_PRIMARY_MODEL = 'gemini-4-hydrogen'` and `GEMINI_FALLBACK_MODEL = 'gemini-2.5-flash'`.
  - `server/intelligenceEngine.ts:584-615`: `tryGeminiExecutiveSummary()` attempts `ai.models.generateContent({ model: GEMINI_PRIMARY_MODEL, ... })` inside `try { ... } catch { // Fall through cleanly to fallback model }` (**completely silent catch — zero error logging!**). When `gemini-4-hydrogen` fails (e.g., unavailable/unsupported model ID for the active API key or `thinkingConfig` incompatibility), execution silently falls through to `GEMINI_FALLBACK_MODEL` (`gemini-2.5-flash`, lines 602-610), returning `{ summary, modelUsed: 'gemini-2.5-flash' }`, which is stamped onto `InteractionAnalysis.modelUsed` (line 1067) and `IntelligenceBrief.modelUsed` (line 787). If both fail (or `CI_DISABLE_LLM === 'true'` / no API key), line 744 stamps `'deterministic-grounded-ci-v2'`.
  - **Additional finding — Narrow LLM scope & cross-file drift:** `tryGeminiExecutiveSummary()` **only** generates the 2–3 sentence `executiveSummary` string (`intelligenceEngine.ts:734-743`); all classification, sentiment, pain points, commitments, and routing are 100% deterministic heuristics. Meanwhile, sibling files disagree on allowed models: `server/geminiService.ts:27` allows `['gemini-4-hydrogen', 'gemini-3.5-flash-lite']`, whereas `server/intelligenceEngine.ts:30-31` and `server/mciAnalyzer.ts:16-17` use `gemini-4-hydrogen` + `gemini-2.5-flash`.
- **Root cause:** **Proven (architectural mismatch + silent fallback) with one runtime detail to confirm.** It is 100% proven that `/api/health` hardcodes `'gemini-4-hydrogen'` while `intelligenceEngine.ts` silently catches primary-model failures and falls back to `'gemini-2.5-flash'`. The *exact* HTTP error returned by the Gemini API for `gemini-4-hydrogen` under the deployed key requires runtime logging verification (see Section 10).
- **Confidence level:** **High (Code mechanism 100% Proven; exact upstream Gemini HTTP error code requires runtime capture)**.
- **Recommended fix:**
  1. Externalize model IDs into a single shared config module (`server/modelConfig.ts`) reading `GEMINI_PRIMARY_MODEL` (defaulting to a verified GA model such as `gemini-2.5-flash`) and `GEMINI_FALLBACK_MODEL` (e.g., `gemini-2.5-flash-lite` or deterministic fallback), imported by `server.ts`, `intelligenceEngine.ts`, and `geminiService.ts`.
  2. Replace silent `catch {}` blocks (`intelligenceEngine.ts:598, 611`) with structured warning logs capturing `{ model, status, errorCode, fallbackUsed }` (never logging secrets or raw PII) and record `fallbackReason` / `activeModel` in `server.ts` `/api/health` (e.g., `configuredPrimaryModel`, `configuredFallbackModel`, `lastObservedModel`, `lastFallbackReason`).
- **Regression test required:** Unit test mocking primary model failure to assert structured fallback logging, accurate `modelUsed` propagation, and consistency between `/api/health` configured models and `modelConfig.ts`.

---

### 2.6 Product Usability & Data Presentation

#### Finding 6.1 — Missing English translation for non-English / code-mixed transcripts (`translationText` is never populated)
- **Browser audit observation:** Multilingual/code-mixed transcripts (Hinglish, Tenglish) appear raw without clean English translations in both summaries and transcript inspection.
- **Source-code evidence:**
  - `server/ingestion.ts:259-289`: `normalizeCompletedInteraction()` calls `analyzeLanguageInput()` from `server/mmi.ts`, **not** `analyzeTranscriptSegments()`, and **never sets `normalizedText` or `translationText`** on returned `TranscriptSegment` objects (`undefined` on 100% of ingested segments).
  - `src/pages/ci/CiIntelligencePage.tsx:610-614`: Conditionally renders `English meaning: {seg.translationText}` — currently **dead code** because `seg.translationText` is always `undefined`.
  - Furthermore, even in `server/mmi.ts:429-460`, `buildNormalizedEnglishNote()` contains only 5 hardcoded personal-loan/billing phrase regexes and otherwise outputs `[HI / hinglish] ${redactedText}` (echoing untranslated text).
- **Root cause:** **Proven — Ingestion pipeline never populates `translationText`, and `mmi.ts` lacks general cross-industry translation.**
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:** Populate `translationText` on non-English / code-mixed segments during analysis (via Gemini structured JSON call when configured, with an expanded cross-industry gloss fallback when offline/deterministic), while always keeping `originalText` immutable and clearly separating *"Original quote"* vs *"English translation"* in the UI.
- **Regression test required:** Assert Hinglish and Tenglish interactions populate non-empty, accurate `translationText` distinct from `originalText` while preserving `originalText` bit-for-bit.

---

#### Finding 6.2 — Raw multilingual transcript fragments, internal slugs, and technical logs leak into business-facing summaries
- **Browser audit observation:** Business users see raw Hinglish/Tenglish snippets duplicated across Steps 1, 2, and 3, technical category slugs (`technical_escalation: ...`), uppercase flags (`(URGENT)`), and raw system log sentences (`"Analysed int_... using ... Correlation: matched_verified_id."`) on Overview, Insights, Trends, and Activity History.
- **Source-code evidence:**
  - `server/intelligenceEngine.ts:278-280`: `keyDiscussionPoints` copies raw `${seg.speakerLabel}: ${text.slice(0, 160)}` verbatim → leaks raw code-mixed lines into Step 1 *"Key topics covered"*.
  - `server/intelligenceEngine.ts:283-294`: `painPoints`, `explicitRequirements`, `unresolvedQuestions`, `escalationSignals` all slice raw `seg.redactedText` verbatim → identical raw Hinglish sentence repeats across Step 1, Step 2, Step 3, and Overview *"Recommended Next Steps"* (`CiOverviewPage.tsx:123`).
  - `server/intelligenceEngine.ts:766`: `brief.headline` formats `${classification.displayLabel} — ${routingDecision.departmentName} (${classification.urgency.toUpperCase()})` (raw uppercase urgency).
  - `server/intelligenceEngine.ts:1071`: `customerIntent` formats `${classification.displayLabel} (${classification.intentType.replace(/_/g, ' ')})` — e.g., `"Technical & SLA Escalation (existing issue)"`, an internal taxonomy label rather than plain-English customer goal.
  - `server/ciStore.ts:978`: `emergingConcerns` formats `` `${anl.issueCategory}: ${anl.painPoints[0].text.slice(0, 72)}` `` — exposing raw snake_case `technical_escalation:` directly in `CiOverviewPage.tsx:446` and `CiPulsePage.tsx:186`!
  - `server/ciStore.ts:428, 551, 703, 893, 918`: `auditLogs[].details` embeds internal IDs (`int_*`, `act_*`, `matched_verified_id`, `technical_escalation`, `meeting_transcript`), which render verbatim in `CiOverviewPage.tsx:483` (*Recent Activity*) and `CiSettingsPage.tsx:744` (*Activity History*).
  - `src/pages/ci/CiIntelligencePage.tsx:346, 385, 635`: Exposes internal `EV-SEG_001` IDs inline in Steps 2 & 3 instead of plain-English labels like *"Customer message #1"*.
- **Root cause:** **Proven — No separation between raw evidence quotes, structured business summaries, and technical audit payloads.**
- **Confidence level:** **High (100% Proven)**.
- **Recommended fix:** Add a dedicated business-presentation formatter (or structured LLM extraction with deterministic English templates) so:
  - Steps 1–3 display **deduplicated, plain-English business summaries** (in `tenantConfig.reportingLanguage`), with exact original/translated quotes linked in Evidence.
  - `emergingConcerns` uses human-readable category labels (`classification.displayLabel`) and normalized issue themes (never raw `snake_case` slugs).
  - `auditLogs` stores `businessSummary` alongside `technicalDetails` (showing `businessSummary` in Overview/Activity History and hiding raw IDs under expandable details).
- **Regression test required:** Assert `emergingConcerns[].concern`, `brief.headline`, `customerIntent`, and business-facing audit summaries contain zero `snake_case` enum slugs (`technical_escalation`, `matched_verified_id`, `meeting_transcript`) and zero internal `int_`/`EV-` prefixes.

---

## 3. Exact File Paths and Relevant Functions

| Area | File Path | Relevant Functions / Symbols | Line Numbers |
|---|---|---|---|
| **Policy & SLA Evaluation** | `server/policyEngine.ts` | `evaluatePoliciesForInteraction()` (`slaBreachedConfirmed`, `requiresHumanReview`) | `456–510` (esp. `482–498`) |
| **Policy UI Outcome** | `src/pages/ci/CiPoliciesPage.tsx` | `recentRuleChecks`, Outcome & Review Needed table cells | `38–62`, `305–322` |
| **Intelligence, Commitments, Evidence, LLM** | `server/intelligenceEngine.ts` | `GEMINI_PRIMARY_MODEL` / `GEMINI_FALLBACK_MODEL`, `extractDimensionsAndCommitments()`, `tryGeminiExecutiveSummary()`, `analyzeCompletedInteraction()` (`requiresHumanTriage`, `evidenceIds`, `brief`, `proposedActions`) | `30–31`, `250–360`, `584–615`, `686–693`, `732–794`, `822–1075` |
| **Dead Escalation Rules Config** | `server/industryPresets.ts` | `INDUSTRY_PRESETS.*.escalationRules`, `createDefaultTenantConfig()` (`webhookSecretConfigured: true`) | `284–288`, `923` |
| **Unused Risk Reference (Legacy MCI)** | `server/mciAnalyzer.ts` | `retentionRiskSignals` | `223–227`, `288–292` |
| **Insights UI (Step 4 & Step 5)** | `src/pages/ci/CiIntelligencePage.tsx` | `attentionItems`, Step 4 commitment label, Step 5 `"No blockers detected"`, dead `seg.translationText` branch | `65–114`, `437–440`, `466–469`, `610–614` |
| **Actions UI (Quote Reuse)** | `src/pages/ci/CiActionsPage.tsx` | `supportingQuotes`, `supportingQuotes[0].quote` | `191–193`, `262–272` |
| **Status & Review Count Mismatch** | `src/lib/businessLabels.ts` | `getBusinessConversationStatus()`, `isConversationNeedingReview()` | `45–73` |
| **Overview KPIs & Activity** | `src/pages/ci/CiOverviewPage.tsx` | `metrics.reviewRequiredCount`, `nextSteps`, `recentActivity` | `46–76`, `112–149`, `224–230`, `473–485` |
| **Pulse KPIs & Concern Grouping** | `server/ciStore.ts` | `analyzeInteraction()`, `computeCustomerPulse()`, `emergingConcerns`, `auditLogs` details | `234`, `428`, `538–551`, `969–984` |
| **Pulse UI Contradiction** | `src/pages/ci/CiPulsePage.tsx` | `Missed commitments` `<MetricTile>` (`policyGapCount` subtext) | `96–101`, `179–195` |
| **Persistence & Volatility** | `server/repositories/ciRepository.ts` | `CiRepository` (sync interface), `InMemoryCiRepository` (`Map`) | `31–81` |
| **Client Session & Legacy Firestore** | `src/context/CiContext.tsx`, `src/lib/firebase.ts`, `src/lib/workspaceRepository.ts` | `sandboxPreviewActive` (`useState(false)`), Firestore client init, legacy Sales Agent repo | `CiContext.tsx:148`; `firebase.ts:7,104`; `workspaceRepository.ts:1–572` |
| **Firestore Rules Mismatch** | `firestore.rules` | `/tenants/{tenantId}/actions/{actionId}` (`blocked_restricted` vs `blocked`) | `419–540` (bug at `511`) |
| **Auth & Tenant Membership Volatility** | `server/auth.ts` | `tenantMembershipStore = new Map()`, `authenticateRequest()` | `155`, `190–294` |
| **Webhook Secret & Replay Cache** | `server/security.ts` | `seenWebhookSignatures`, `getWebhookSigningSecret()`, `verifyWebhookSignature()` | `55–160` |
| **Connector Hardcoding & Global Sandbox** | `server/connectors/sandboxCrmErp.ts`, `crmAdapter.ts`, `resolveIqAdapter.ts` | `getAllConnectorConfigs()` (`conn_hmac_webhook_gateway: 'connected'`, `lastCheckedAt: now`), `_tenantId` ignored | `sandboxCrmErp.ts:178–190, 262–264, 461–570`; `crmAdapter.ts:103–105`; `resolveIqAdapter.ts:78–80` |
| **Health Endpoint** | `server.ts` | `GET /api/health` (`defaultModel: 'gemini-4-hydrogen'`) | `109–130` |
| **Ingestion & Missing Translation** | `server/ingestion.ts`, `server/mmi.ts` | `normalizeCompletedInteraction()` (omits `translationText`), `buildNormalizedEnglishNote()`, `analyzeTranscriptSegments()` | `ingestion.ts:259–289`; `mmi.ts:429–572` |
| **Demo Transcripts & Webhook Routes** | `server/ciHandlers.ts` | Webhook header parsing, Enterprise SaaS Hinglish demo payload | `80–112`, `341–365` |

---

## 4. Proven Root Causes versus Hypotheses

| # | Audit Finding | Classification | Proof / Uncertainty Basis |
|---|---|---|---|
| 1 | 11h vs 4h SLA breach marked `"Followed"` | **PROVEN ROOT CAUSE** | `policyEngine.ts:482-497` omits `slaBreachedConfirmed` from `requiresHumanReview`; `CiPoliciesPage.tsx:306-315` ignores `slaBreachedConfirmed`. |
| 2 | `"No blockers detected"` despite renewal threat & outage | **PROVEN ROOT CAUSE** | `intelligenceEngine.ts` has no risk model or renewal regex; `escalationRules` is dead config; `CiIntelligencePage.tsx:65-114` checks only 6 integrity flags. |
| 3 | Customer request labeled `"Promised by the customer"` | **PROVEN ROOT CAUSE** | `intelligenceEngine.ts:316` hardcodes `promisedBy: 'customer'` on customer deadline matches. |
| 4 | Same evidence quote repeated on all recommended actions | **PROVEN ROOT CAUSE** | `intelligenceEngine.ts:792` attaches identical `evidenceIndex.slice(0, 5)` to every action; `CiActionsPage.tsx:269` renders only `supportingQuotes[0]`. |
| 5 | Dashboard review count (`0`) disagrees with `"Ready for review"` | **PROVEN ROOT CAUSE** | `requiresHumanTriage` is `false` for verified SLA breaches (`ciStore.ts:538`); `isConversationNeedingReview()` (`businessLabels.ts:71-73`) excludes `ready_for_review`. |
| 6 | `"Missed commitments"` has contradictory `"0 missing business rules"` subtext | **PROVEN ROOT CAUSE** | `CiPulsePage.tsx:96-101` binds `pulse.policyGapCount` as subtext of `pulse.missedCommitmentsCount`. |
| 7 | Data lost on server restart; Sandbox logged out on refresh | **PROVEN ROOT CAUSE** | `InMemoryCiRepository` (`Map`), 4 other RAM singletons, and ephemeral React `useState(false)` for `sandboxPreviewActive` (`CiContext.tsx:148`). |
| 8 | `"Verified HMAC Webhook Gateway"` shows `"Connected"` unverified | **PROVEN ROOT CAUSE** | `sandboxCrmErp.ts:554,567` hardcodes `status: 'connected'` and `lastCheckedAt: now`; `security.ts:69-70` generates random secret in RAM when unset. |
| 9 | `/api/health` says `gemini-4-hydrogen` while record says `gemini-2.5-flash` | **PROVEN MECHANISM + RUNTIME HYPOTHESIS** | **Proven:** `server.ts:126` hardcodes `gemini-4-hydrogen`; `intelligenceEngine.ts:585-610` silently catches primary errors and falls back to `gemini-2.5-flash`. **Hypothesis:** Exact upstream Gemini API error (404 model not found vs 403 entitlement vs `thinkingConfig` rejection) is hidden by silent `catch {}` and requires runtime capture. |
| 10 | Missing English translations & raw Hinglish/slugs in summaries | **PROVEN ROOT CAUSE** | `ingestion.ts:259-289` never sets `translationText`; `intelligenceEngine.ts:278-294,766,1071` and `ciStore.ts:978` copy raw segments and snake_case slugs. |
| 11 | Firestore rules failure on restricted actions once wired | **PROVEN LATENT DEFECT** | `firestore.rules:511` validates `approvalState == 'blocked_restricted'`, while app code writes `approvalState: 'blocked'` (`intelligenceEngine.ts:1034`). |

---

## 5. Data Flow and Dependency Explanation

Tracing the Enterprise SaaS Hinglish outage interaction (`SUB-SAAS-2026-7710`) end-to-end demonstrates exactly where signal fidelity is preserved vs dropped:

```
1. INGESTION (server/ingestion.ts:normalizeCompletedInteraction)
   ├─ Parses transcript lines -> 2 segments (seg_001 customer Hinglish, seg_002 agent English)
   ├─ Runs PII redaction & prompt-injection scan
   ├─ Calls mmi.analyzeLanguageInput() -> primaryLanguage='hi', style='hinglish'
   └─ [DROP #1] Does NOT call analyzeTranscriptSegments() or populate translationText/normalizedText.
                Sets reviewStatus='pending_review', processingStatus='ingested'.

2. CORRELATION (server/connectors/crmAdapter.ts -> sandboxCrmErp.ts)
   ├─ Matches verified IDs: CUST-SAAS-7710 + SUB-SAAS-2026-7710
   ├─ Loads ERP record: promisedSlaHours=4, elapsedHours=11, slaBreached=true  [ACCURATE]
   └─ [CAVEAT] _tenantId ignored in sandbox adapter; global openCases shared across tenants.

3. CLASSIFICATION (server/classificationService.ts)
   ├─ Matches 'technical_escalation', urgency='urgent', isAmbiguousCategory=false  [ACCURATE]
   └─ [DROP #2] tenantConfig.escalationRules (incl. esc_saas_churn) is NOT evaluated.

4. POLICY EVALUATION (server/policyEngine.ts:evaluatePoliciesForInteraction)
   ├─ Applies POL-SAAS-SLA-01 (4h SLA), conflicts=[], policyGapDetected=false
   ├─ Computes slaBreachedConfirmed=true, slaTargetHours=4  [ACCURATE]
   └─ [DROP #3] requiresHumanReview = conflicts.length > 0 || policyGapDetected -> FALSE!

5. INTELLIGENCE & ACTION GENERATION (server/intelligenceEngine.ts:analyzeCompletedInteraction)
   ├─ [DROP #4] extractDimensionsAndCommitments():
   │    • Misses renewal threat ("warna renewal risk hoga"); no identifiedRisks model.
   │    • Hardcodes customer deadline ("by today EOD") as promisedBy='customer'.
   │    • Copies raw Hinglish text verbatim into keyDiscussionPoints, painPoints, explicitRequirements.
   ├─ [DROP #5] tryGeminiExecutiveSummary():
   │    • Calls 'gemini-4-hydrogen' -> error silently swallowed in catch {} -> falls back to 'gemini-2.5-flash'.
   │    • Meanwhile GET /api/health still statically returns defaultModel='gemini-4-hydrogen'.
   ├─ [DROP #6] requiresHumanTriage = false (ignores slaBreachedConfirmed & urgent renewal risk).
   └─ [DROP #7] evidenceIds = evidenceIndex.slice(0, 5) attached identically to ALL proposed actions.

6. STORAGE & PULSE AGGREGATION (server/ciStore.ts -> InMemoryCiRepository)
   ├─ processingStatus = requiresHumanTriage ? 'awaiting_review' : 'analysed' -> 'analysed'
   ├─ Stored ONLY in process RAM Map (lost on restart).
   ├─ computeCustomerPulse():
   │    • missedCommitmentsCount = 1 (correct), policyGapCount = 0 (correct)
   │    • [DROP #8] emergingConcerns keys by `${issueCategory}: ${rawText.slice(0,72)}` -> snake_case leak & no grouping.
   └─ auditLogs[].details stores raw technical log strings.

7. UI PRESENTATION (src/lib/businessLabels.ts + src/pages/ci/*)
   ├─ CiOverviewPage: reviewRequiredCount = 0 (excludes 'ready_for_review'), contradicts Inbox status!
   ├─ CiIntelligencePage:
   │    • Step 4 renders "Promised by the customer" for EOD fix demand.
   │    • Step 5 checks only 6 integrity flags -> prints "No blockers detected".
   │    • Transcript English meaning branch is dead code (translationText === undefined).
   ├─ CiPoliciesPage: Ignores slaBreachedConfirmed -> prints Outcome="Followed", Review Needed="No".
   ├─ CiActionsPage: Renders supportingQuotes[0].quote -> identical first transcript line on every action.
   ├─ CiPulsePage: Pairs missedCommitmentsCount (1) with policyGapCount subtext ("0 missing business rules").
   └─ CiIntegrationsPage: Renders hardcoded conn_hmac_webhook_gateway status="Connected".
```

---

## 6. Recommended Architectural Changes

All recommendations preserve MyMark Conversation Intelligence's strict ecosystem boundary: it remains the **post-interaction intelligence, evidence, and governed handoff layer** (not a duplicate CRM, ResolveIQ ticketing suite, or standalone account-health product).

### 6.1 Unified Risk Model inside `InteractionAnalysis` (Not a Separate Engine)
- Add `identifiedRisks: IdentifiedRisk[]` directly to `InteractionAnalysis` (`src/types/ci.ts`):
  ```ts
  export type RiskCategory =
    | 'sla_breach'
    | 'renewal_churn_risk'
    | 'overdue_commitment'
    | 'production_incident'
    | 'repeated_unresolved_concern'
    | 'compliance_privacy_risk';

  export interface IdentifiedRisk {
    riskId: string;
    category: RiskCategory;
    severity: 'critical' | 'high' | 'medium' | 'low';
    title: string;                // Plain-English business title
    summary: string;              // Why it matters operationally/commercially
    ruleTriggered?: string;       // e.g. esc_saas_churn or POL-SAAS-SLA-01
    classification: FactClassification;
    evidenceIds: string[];        // Verified evidence references only
    requiresHumanAttention: boolean;
  }
  ```
- **Evaluation inside `server/intelligenceEngine.ts`:**
  1. Execute `tenantConfig.escalationRules` against transcript + normalized English text.
  2. Emit `sla_breach` whenever `policyEvaluation.slaBreachedConfirmed` is true (and a `needs_verification` SLA risk when transcript states a multi-hour/multi-day delay without a linked ERP record).
  3. Emit `renewal_churn_risk` using multilingual churn/renewal/competitor cues (`renewal`, `churn`, `warna renewal`, `cancel`, `switch vendor`, `competitor`, `reconsider`, plus regional equivalents).
  4. Emit `repeated_unresolved_concern` by querying `ciStore` for prior unreviewed/unresolved interactions on the same `matchedCustomerId` and `issueCategory` within the last 30 days.
- **Downstream consumers:** Feeds Step 5 (*What needs attention?*), `requiresHumanTriage`, Overview review counts, CRM `risk_signal` activity payloads, and ResolveIQ priority handoffs. Deprecate/archive the unused parallel `server/mci*` engine to prevent logic drift.

### 6.2 Durable Persistence Architecture & Session Reliability
- **Refactor `CiRepository` to Async (`Promise`-based):** Convert `server/repositories/ciRepository.ts` methods to async (`getInteraction`, `saveInteraction`, `listTenantWorkspace`, `appendAuditLog`, etc.) and avoid loading an entire tenant's unbounded history into a single monolithic document.
- **Storage Backend Options & Recommendation:**
  - **Option A — Firestore (Recommended fastest path for this repo):** Already provisioned (`firebase-applet-config.json`), security rules already drafted for `/tenants/{tenantId}/...` (`firestore.rules:419-540`). Requires adding `firebase-admin` (or verified server credentials) for server-side writes, fixing `firestore.rules:511` (`approvalState == 'blocked'`), moving `tenantMembershipStore`, `handoffs`, and webhook replay nonces into Firestore collections with TTL, and tenant-scoping `sandboxCrmErpConnector`.
  - **Option B — PostgreSQL / Cloud SQL (Recommended if complex cross-tenant BI/SQL reporting or relational joins are prioritized):** Better suited for ad-hoc aggregations (`computeCustomerPulse` across 10k+ interactions), strict foreign-key integrity, and transactional idempotency keys (`UNIQUE (tenant_id, idempotency_key)`), though it requires provisioning Cloud SQL + Drizzle ORM.
- **Client Session Reliability:** Persist `sandboxPreviewActive` (and active sandbox role/tenant) in `sessionStorage` inside `src/context/CiContext.tsx` so browser reload preserves the session cleanly without affecting Firebase Auth sessions, and clear it on Sign Out.

### 6.3 Honest Integration & Health Verification Layer
- Remove all hardcoded `status: 'connected'` and fabricated `lastCheckedAt: now` values from `server/connectors/sandboxCrmErp.ts`.
- Enforce a strict 4-state connector truth table:
  - `configuration_required`: Required env vars/credentials missing or placeholder (`MY_WEBHOOK_SIGNING_SECRET`).
  - `configured_unverified`: Secret/endpoint configured, no verified handshake/delivery yet.
  - `sandbox`: Local sandbox adapter explicitly active.
  - `connected`: **Only** after a verified test/delivery succeeds, displaying the real stored `lastVerifiedAt` timestamp.
- Add a dedicated admin endpoint `POST /api/ci/connectors/:connectorId/verify` (and signed webhook self-test in sandbox) so operators can actively verify integrations.
- Upgrade `GET /api/health` (`server.ts:116-130`) to report real dependency readiness (`storageBackend`, `webhookSecretConfigured`, `configuredPrimaryModel`, `configuredFallbackModel`, `lastObservedModel`, `lastModelFallbackReason`).

### 6.4 Centralized Model Configuration & Structured Observability
- Create `server/modelConfig.ts` as the single source of truth for `GEMINI_PRIMARY_MODEL` (default: verified GA model e.g. `gemini-2.5-flash`) and `GEMINI_FALLBACK_MODEL`, read from environment variables and documented in `.env.example`.
- Replace silent `catch {}` blocks in `server/intelligenceEngine.ts:598, 611` with structured error logging (capturing HTTP status, error code, model ID, latency, never PII/API keys) and track model-fallback metrics in memory/logs.

### 6.5 Business Presentation & Multilingual Translation Pipeline
- **Commitment Semantics:** Separate `requestedBy` vs `obligatedParty` and add `commitmentType` (`company_promise | customer_requested_deadline | customer_promise | sla_obligation`).
- **Action-Specific Evidence Binding:** Replace `evidenceIndex.slice(0, 5)` with per-action causal evidence selection (`selectEvidenceForAction()`).
- **Multilingual Translation Pipeline:** Populate `translationText` for all non-English / code-mixed segments (while keeping `originalText` immutable), and build business-facing English summaries (`brief`, `keyDiscussionPoints`, `customerIntent`, `emergingConcerns`) from translated/normalized semantics rather than slicing raw Hinglish/Tenglish lines.
- **Human-Readable Audit Summaries:** Store `summary` (plain business English) separately from `technicalMetadata` on `CiAuditEvent`.

---

## 7. Regression Test Plan

### 7.1 Audit of Existing Test Coverage (9 Suites)
| Existing Test File | What It Covers Today | Why It Missed the Audit Bugs |
|---|---|---|
| `tests/ci-evolution-e2e.test.ts` | 13-step SaaS flow, Healthcare/Logistics presets, unknown category, citation gate, duplicate webhooks, tenant isolation, eval sign-off | Asserted `slaBreachedConfirmed === true` (line 111) and `commitments.some(c => c.requestedDeadline)` (line 99), **without** asserting `promisedBy !== 'customer'`, `requiresHumanReview === true`, `identifiedRisks`, distinct action `evidenceIds`, or UI rendering. Also ran with `CI_DISABLE_LLM = 'true'` (line 38). |
| `tests/ci-policy-conflicts.test.ts` | Ambiguous `"Ramesh Kumar"`, conflicting SLA policies, billing dispute no-refund, signed webhook dedup | Tested only policy *conflicts* (2 policies), never an *SLA breach without conflict*. |
| `tests/ci-security-auth.test.ts` | RS256 JWT verification, RBAC matrix, HMAC signature/replay/staleness, PII redaction, prompt injection | Passed an explicit test secret into `verifyWebhookSignature`; never tested unset/placeholder `WEBHOOK_SIGNING_SECRET` connector status. |
| `tests/ci-vertical-slice.test.ts` | Tenglish loan support vertical slice, Tier 3 approval/execution, Tier 4 403 block, Pulse min-cohort gate | Tested `pulse.sampleSize`/`sufficientCohort` only, not `missedCommitmentsCount` vs `policyGapCount` UI copy or `translationText`. |
| `firestore.rules.test.ts` | Static regex checks on `firestore.rules` & `firebase-blueprint.json` | Checked text presence of `match /tenants/{tenantId}` only; never executed rules against the Firebase Emulator or validated field enum parity (`blocked` vs `blocked_restricted`). |
| `tests/mci-e2e.test.ts`, `tests/mmi.test.ts`, `tests/guardrails.test.ts`, `tests/analytics.test.ts` | Legacy MCI / Sales Agent / MMI unit checks | Test legacy modules (`mciStore`, `guardrails`, `src/lib/analytics.ts`), not active CI intelligence/UI regressions. |

### 7.2 Required New Regression Tests

| Audit Finding | Target Test File | Concrete Assertions & Passing Condition |
|---|---|---|
| **1.1 SLA Breach Outcome** | `tests/ci-policy-conflicts.test.ts` + UI unit test | Given `elapsedHours=11`, `slaTargetHours=4`, `conflicts=[]`: assert `complianceStatus === 'sla_breached'`, `slaBreachedConfirmed === true`, `requiresHumanReview === true`, and rule-check formatter returns `"SLA breached"` (never `"Followed"`). |
| **1.2 Renewal Threat & Risks** | `tests/ci-risk-intelligence.test.ts` *(new)* | Given Hinglish SaaS outage (`warna renewal risk hoga`, `240 engineers blocked`, 11h SLA breach): assert `identifiedRisks` includes `sla_breach` (critical) + `renewal_churn_risk` (high) with verified `evidenceIds`, `tenantConfig.escalationRules` triggered, and Step 5 attention builder returns ≥ 2 items (never empty). |
| **1.3 Commitment Attribution** | `tests/ci-risk-intelligence.test.ts` *(new)* | Assert `"Urgent fix chahiye by today EOD"` produces `commitmentType === 'customer_requested_deadline'` and `obligatedParty === 'company'` (never `promisedBy: 'customer'`); assert `"I will upload the signed PO by Friday"` produces `commitmentType === 'customer_promise'`. |
| **1.4 Action-Specific Evidence** | `tests/ci-evolution-e2e.test.ts` | Assert `publish_crm_activity`, `handoff_resolveiq_issue`, and `restricted_financial` each attach distinct causal `evidenceIds` (e.g., ResolveIQ prioritizes `EV-ERP-*` + `EV-POL-*`; CRM prioritizes `EV-CRM-*` + customer intent) rather than identical `evidenceIndex.slice(0, 5)`. |
| **1.5 Dashboard vs Status Parity** | `tests/ci-status-consistency.test.ts` *(new)* | Assert `requiresHumanTriage === true` on confirmed SLA breach & high/critical risk; assert Overview `reviewRequiredCount`, sidebar badge count, and Inbox `review_required` filter count are strictly equal across all lifecycle states (`ingested`, `awaiting_review`, `analysed`, `reviewed`, `escalated`). |
| **1.6 Pulse KPI Subtext** | `tests/ci-pulse-presentation.test.ts` *(new)* | Assert `Missed commitments` metric subtext references verified overdue commitments/breached conversations and never interpolates `policyGapCount`; assert `emergingConcerns` groups 2 similar SSO outages under count `2` without raw `snake_case` slugs. |
| **3.1 Persistence & Session** | `tests/ci-persistence.test.ts` *(new)* | Instantiate Store A → ingest, analyse, approve action, add policy → instantiate Store B against same repository backing → assert 100% data parity; verify tenant A reset does not clear tenant B CRM records; verify `sandboxPreviewActive` restores from `sessionStorage` and clears on sign-out. |
| **4.1 Honest Connectors** | `tests/ci-integrations-honesty.test.ts` *(new)* | With `WEBHOOK_SIGNING_SECRET` unset or `'MY_WEBHOOK_SIGNING_SECRET'`: assert `conn_hmac_webhook_gateway.status === 'configuration_required'`, `webhookSecretConfigured === false`, and `lastCheckedAt === undefined`. After valid secret + verified webhook POST: assert status becomes `'connected'` with real timestamp. |
| **5.1 Model Config & Health** | `tests/ci-model-config.test.ts` *(new)* | Assert `/api/health` `configuredPrimaryModel` matches `server/modelConfig.ts` env override; mock primary model error and assert structured warning log + accurate `modelUsed` + health fallback reporting. |
| **6.1–6.2 Translation & Copy** | `tests/ci-multilingual-presentation.test.ts` *(new)* | Assert Hinglish/Tenglish segments populate non-empty `translationText` while keeping `originalText` unmodified; assert `customerIntent`, `brief.headline`, `emergingConcerns`, and business audit summaries contain zero raw `snake_case` IDs. |
| **Firestore Rules Parity** | `firestore.rules.test.ts` | Assert every `ProposedAction.approvalState` and `status` enum value in `src/types/ci.ts` is accepted by `firestore.rules` (catching the `blocked` vs `blocked_restricted` bug). |

---

## 8. Dependencies and Implementation Risks

1. **Synchronous-to-Asynchronous `CiRepository` Refactoring Risk:** `server/ciStore.ts` currently exposes ~20 synchronous methods (`ingestInteraction`, `getWorkspaceSnapshot`, `approveAction`, `addPolicy`, etc.) called directly by both `server/ciHandlers.ts` and multiple test files (`tests/ci-policy-conflicts.test.ts`, `tests/ci-evolution-e2e.test.ts`). Migrating `CiRepository` to `async` requires updating every caller and test to `await`, and introducing careful transactional locking/idempotency checks to prevent race conditions under concurrent webhook deliveries.
2. **Firestore Security Rules Governance & Schema Mismatch:** `firestore.rules:421` carries an explicit warning (*"DO NOT deploy to production without approval"*) and contains the proven `blocked_restricted` enum bug on line `511`. Deploying server-side Firestore persistence requires (a) fixing line 511, (b) installing `firebase-admin` or configuring authenticated server credentials (not currently in `package.json`), and (c) validating rules in the Firebase Emulator before deployment.
3. **Breaking Existing Test Assumptions:** Updating `requiresHumanTriage`, `processingStatus`, `promisedBy`, and `evidenceIds` may require updating assertions in `tests/ci-evolution-e2e.test.ts` (e.g., line 99 checking `commitments` shape) and `tests/ci-vertical-slice.test.ts`. Existing contract invariants (Tier 3 approval gate, Tier 4 403 hard-block, citation verification stripping fabricated IDs, idempotency, tenant RBAC) must remain strictly preserved.
4. **LLM Latency, Quota & Offline Determinism:** Expanding Gemini usage from executive-summary-only (`intelligenceEngine.ts:734`) to segment translation + plain-English concern extraction increases API latency and token cost. Solutions must batch translation + structured business-summary extraction into a **single structured JSON Gemini call per interaction** with strict deterministic fallback so `CI_DISABLE_LLM=true` tests remain fast and offline-safe.
5. **Webhook Secret Fail-Closed Impact on Local Dev / Tests:** Changing `getWebhookSigningSecret()` to fail closed when `WEBHOOK_SIGNING_SECRET` is unset must preserve a clean opt-in test/dev secret mechanism (or explicit test env var setup as already done in `tests/ci-policy-conflicts.test.ts:120`) so `tests/ci-evolution-e2e.test.ts:323` does not break unexpectedly.

---

## 9. Prioritised Implementation Roadmap

### Phase 0 — Immediate Fixes (Implement First: Days 1–3)
*Highest business-trust impact, lowest architectural risk, zero new infrastructure dependencies.*
1. **Fix SLA breach rule outcome & human review flag** (`server/policyEngine.ts`, `src/pages/ci/CiPoliciesPage.tsx`): Surface confirmed SLA breaches as `"SLA breached"`, never `"Followed"`, and set `requiresHumanReview = true`.
2. **Fix commitment attribution semantics** (`src/types/ci.ts`, `server/intelligenceEngine.ts`, `src/pages/ci/CiIntelligencePage.tsx`): Distinguish customer-requested deadlines (`obligatedParty: 'company'`) from actual customer promises.
3. **Fix action-specific evidence binding** (`server/intelligenceEngine.ts`, `src/pages/ci/CiActionsPage.tsx`): Map each action type to its specific causal `evidenceIds` and render contextual evidence instead of repeating `evidenceIndex[0]`.
4. **Fix Dashboard vs Conversation Status consistency** (`server/intelligenceEngine.ts`, `server/ciStore.ts`, `src/lib/businessLabels.ts`, `src/pages/ci/CiOverviewPage.tsx`): Align `requiresHumanTriage` and unified review status/counts across Overview, Sidebar, Inbox, and Insights.
5. **Fix `"Missed commitments"` contradictory subtext & `emergingConcerns` slug leakage** (`src/pages/ci/CiPulsePage.tsx`, `server/ciStore.ts`).
6. **Fix Sandbox Preview browser-reload logout** (`src/context/CiContext.tsx`): Persist sandbox preview mode in `sessionStorage` with clean Sign Out teardown.
7. **Fix dishonest Webhook Gateway status & hardcoded model reporting** (`server/connectors/sandboxCrmErp.ts`, `server/security.ts`, `server/industryPresets.ts`, `server/modelConfig.ts`, `server.ts`, `server/intelligenceEngine.ts`): Dynamic connector status, real `lastCheckedAt`, env-driven model config, and structured Gemini error/fallback logging.

### Phase 1 — Short-Term Core Architecture (Implement Next: Days 4–10)
*Closes the foundational intelligence, multilingual usability, and risk gaps.*
8. **Implement Unified `IdentifiedRisk[]` Model & Activate `TenantConfig.escalationRules`** (`src/types/ci.ts`, `server/intelligenceEngine.ts`, `src/pages/ci/CiIntelligencePage.tsx`): Detect SLA breaches, multilingual renewal/churn threats, production incidents, overdue commitments, and repeated unresolved concerns; wire into Step 5 (*What needs attention?*) and CRM/ResolveIQ payloads.
9. **Implement Real Multilingual Translation & Business Summary Formatting** (`server/ingestion.ts`, `server/mmi.ts`, `server/intelligenceEngine.ts`, `server/ciStore.ts`): Populate `translationText` on non-English/code-mixed segments, deduplicate Steps 1–3 into plain business English, and add human-readable `auditLogs[].summary`.
10. **Add Full Regression Test Suite** (all new test files in Section 7.2) so every audit finding is permanently locked against regressions.

### Phase 2 — Medium-Term Production Persistence (Implement Third: Weeks 2–3)
*Requires schema/rules approval and infrastructure wiring.*
11. **Async `CiRepository` + Durable Database Backend (Firestore or PostgreSQL)**: Migrate `ciStore`, `tenantMembershipStore`, handoffs, and webhook replay cache off volatile RAM; fix `firestore.rules:511` (`blocked` vs `blocked_restricted`); tenant-isolate sandbox CRM state.
12. **Live Connector Verification Endpoints**: Add explicit `POST /api/ci/connectors/:id/verify` health probes for Webhook Gateway, MyMark CRM, and MyMark ResolveIQ.

### Explicitly Deferred (Do NOT Implement Now)
- **Live MyMark CRM & MyMark ResolveIQ Production OAuth/API Adapters:** Defer until target production API contracts, OAuth/API credentials, and webhook schemas for MyMark CRM and ResolveIQ are finalized; keep adapters honestly marked `configuration_required` with clearly labeled sandbox delivery in the meantime.
- **Full Removal / Migration of Legacy `server/mci*` & `src/lib/workspaceRepository.ts` Files:** Defer cleanup until after Phase 0–1 fixes ship, to avoid destabilizing the existing 4 legacy test suites (`mci-e2e`, `mmi`, `guardrails`, `analytics`) while fixing active CI defects.
- **Multi-Region Webhook Replay Store (Redis) & Cross-Tenant Analytics Warehouse:** Defer until single-region durable DB persistence (Phase 2) is operational and traffic exceeds single-instance volume.
- **Automated Outbound Remediation / Ticket Resolution Workflows:** Permanently out of scope for MyMark Conversation Intelligence — issue lifecycle and customer master data belong to MyMark ResolveIQ and MyMark CRM respectively.

---

## 10. Findings That Still Require Runtime Verification

The following items cannot be proven solely from static source-code inspection and must be verified against the live deployed runtime environment:

1. **Exact Upstream Gemini API Failure for `gemini-4-hydrogen`:** While `/api/health` was verified locally to return `"geminiConfigured": true, "defaultModel": "gemini-4-hydrogen"`, the empty `catch {}` block in `server/intelligenceEngine.ts:598` suppresses the exact HTTP status code and message returned by Google's Gemini endpoint for `gemini-4-hydrogen` under the deployed `GEMINI_API_KEY` (e.g., `404 NOT_FOUND` vs `403 PERMISSION_DENIED` vs unsupported `thinkingConfig`). Confirm after enabling structured fallback logging.
2. **Production Environment Variable State:** Verify in the deployed hosting environment whether `WEBHOOK_SIGNING_SECRET`, `NODE_ENV`, `GEMINI_API_KEY`, and `FIREBASE_PROJECT_ID` are set, non-placeholder, and not relying on ephemeral fallbacks.
3. **Firebase Authentication & Firestore Live Connectivity:** Confirm that Google Sign-In tokens issued in production verify cleanly against `https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com` (`server/auth.ts:51`) without egress/firewall timeouts, and validate `firestore.rules` (post line-511 fix) in the Firebase Emulator and staging project.
4. **End-to-End External HMAC Webhook Round-Trip:** Once `WEBHOOK_SIGNING_SECRET` is provisioned, verify an actual external HTTPS webhook POST (checking reverse-proxy raw body preservation on `req.rawBody` in `server.ts:109-111`, header casing for `x-mymark-signature`, `x-mymark-timestamp`, `x-mymark-tenant-id`, and replay rejection across restarts).
5. **Multilingual Translation Accuracy & Latency Under Live Gemini:** Measure real-world latency and translation accuracy across all 6 target languages and 5 code-mixed patterns (Hinglish, Tenglish, Tanglish, Kanglish, Manglish) once `translationText` generation is wired into the analysis pipeline.
6. **Live MyMark CRM & ResolveIQ Integration Contracts:** Verify payload schemas, idempotency headers, auth tokens, and error-handling behavior when live CRM and ResolveIQ endpoints become available.
