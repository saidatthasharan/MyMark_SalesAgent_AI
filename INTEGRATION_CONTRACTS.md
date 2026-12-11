# MyMark Conversation Intelligence — Integration & Persistence Contracts

## 1. Ecosystem Ownership Boundaries

| Product | Owns | Does NOT Own |
| --- | --- | --- |
| **MyMark Conversation Intelligence** | Post-interaction ingestion, transcript redaction & analysis, 15-dimension intelligence, 5-way evidence provenance, VoC Customer Pulse, policy/compliance evaluation, governance, recommended actions & ecosystem handoffs. | Customer/account master data, sales pipeline forecasting, issue/ticket resolution lifecycle & SLA execution. |
| **MyMark CRM** | Customer & account master records, contacts, leads/opportunities, pipeline stages, commercial forecasting, relationship history. | Transcript parsing, compliance policy conflict analysis, issue resolution SLAs. |
| **MyMark ResolveIQ** | Issue/ticket lifecycle, assignment & escalation queues, SLA tracking, resolution workflows, resolution ownership & completion. | Transcript intelligence ingestion, CRM sales pipeline. |

---

## 2. MyMark CRM Adapter Contract (`server/connectors/crmAdapter.ts`)

Current runtime status: **`SandboxMyMarkCrmAdapter` (`isSandbox: true`)** — Live MyMark CRM shows **`Configuration Required`** until `MYMARK_CRM_BASE_URL` and OAuth2/API credentials are provisioned.

### Read Operations (Verified-ID Only — Never Auto-Link on Common Name Alone)
- `findCustomerByVerifiedId(tenantId, claims)` -> `CorrelationResult`
  - Accepts `customerId`, `accountId`, `applicationId`, `orderId`, `caseId`, or `claimedName + phoneLast4`.
  - Returns `matched_verified_id` | `ambiguous_multiple_matches` | `unmatched_external_id`.
- `getCustomerProfile(tenantId, customerId)` -> `CrmCustomerRecord | null`
- `getContacts(tenantId, customerId)` -> `CrmContactSummary[]`
- `getAccountContext(tenantId, customerId)` -> `CrmAccountContext | null`

### Approval-Gated Write Operations
- `publishInteractionSummary(input)` -> `CrmPublicationResult` (`SBX-CRM-SUM-*` in Sandbox)
- `publishInteractionInsights(input)` -> `CrmPublicationResult` (`SBX-CRM-INS-*` in Sandbox)
- `publishApprovedActivity(input)` -> `CrmPublicationResult` (`SBX-CRM-ACT-*` in Sandbox)
  - Required fields: `tenantId`, `interactionId`, `idempotencyKey`, `customerId`, `activityType`, `subject`, `body`, `approvedBy`, `evidenceIds[]`, `policyDocIds[]`.
  - Enforces idempotency by `(tenantId, idempotencyKey)` and never overwrites CRM master customer fields.

---

## 3. MyMark ResolveIQ Adapter Contract (`server/connectors/resolveIqAdapter.ts`)

Current runtime status: **`SandboxMyMarkResolveIqAdapter` (`isSandbox: true`)** — Live MyMark ResolveIQ shows **`Configuration Required`** until `MYMARK_RESOLVEIQ_BASE_URL` and callback secrets are provisioned.

### Handoff & Sync Operations
- `createIssue(input)` -> `ResolveIqIssueStub` (`SBX-RIQ-*` in Sandbox)
  - Required fields: `tenantId`, `interactionId`, `idempotencyKey`, `customerId`, `title`, `summary`, `category`, `assignedQueue`, `priority`, `slaTargetHours?`, `evidenceIds[]`, `policyDocIds[]`, `approvedBy`.
- `getIssueStatus(tenantId, externalReferenceId)` -> `ResolveIqIssueStub | null`
- `getIssueReference(tenantId, interactionId)` -> `ResolveIqIssueStub | null`
- `addSupportingEvidence(tenantId, externalReferenceId, evidenceIds)` -> `ResolveIqIssueStub | null`
- `submitPriorityAndSla(tenantId, externalReferenceId, priority, slaTargetHours)` -> `ResolveIqIssueStub | null`
- `receiveResolutionUpdate(tenantId, externalReferenceId, status, note)` -> `ResolveIqIssueStub | null`

---

## 4. Inbound Webhook Contract (`POST /api/ci/webhooks/interaction`)

- Required headers:
  - `x-mymark-signature`: `sha256=<hex>` computed over `<timestamp>.<rawBody>` using tenant/webhook HMAC secret
  - `x-mymark-timestamp`: Unix epoch seconds (must be within ±300s replay window)
  - `x-mymark-tenant`: Tenant workspace ID
- Supported channels: `ai_voice_call`, `human_voice_call`, `contact_centre`, `meeting_transcript`, `customer_email`, `chat_conversation`, `manual_entry`.
- Duplicate protection: `sha256(tenantId | sourceProvider | externalInteractionId)` returns `200 { duplicate: true }` and increments `duplicateAttemptsBlocked`.

---

## 5. Persistence Abstraction & Production Migration (`server/repositories/ciRepository.ts`)

Current runtime status: **`InMemoryCiRepository` (`storageMode: 'in_memory_sandbox'`)**. All business logic depends strictly on the `CiRepository` interface so storage can be swapped without modifying intelligence, policy, or governance engines.

### Recommended Production Schema (PostgreSQL / Drizzle ORM)
1. `ci_tenants` (`tenant_id PK`, `organization_name`, `industry_preset_id`, `config_json`, `updated_at`)
2. `ci_interactions` (`interaction_id PK`, `tenant_id FK`, `idempotency_key UNIQUE`, `external_interaction_id`, `channel`, `source_provider`, `correlation_json`, `segments_redacted_json`, `raw_transcript_sha256`, `processing_status`, `review_status`, `ingested_at`)
3. `ci_analyses` (`analysis_id PK`, `interaction_id FK`, `tenant_id FK`, `issue_category`, `sentiment_json`, `urgency`, `dimensions_json`, `evidence_index_json`, `policy_eval_json`, `routing_json`, `analysed_at`)
4. `ci_actions` (`action_id PK`, `interaction_id FK`, `tenant_id FK`, `action_type`, `tier`, `handoff_category`, `handoff_status`, `status`, `idempotency_key UNIQUE`, `external_reference_id`, `approved_by`, `executed_at`)
5. `ci_handoffs` (`handoff_id PK`, `tenant_id FK`, `interaction_id FK`, `action_id FK`, `destination_system`, `external_reference_id`, `status`, `payload_json`, `created_at`)
6. `ci_policies` (`doc_id`, `version`, `tenant_id`, `approval_status`, `precedence_level`, `effective_date`, `expiry_date`, `sections_json`, PRIMARY KEY `(tenant_id, doc_id, version)`)
7. `ci_audit_logs` (`audit_id PK`, `tenant_id`, `timestamp`, `actor_id`, `actor_role`, `action`, `resource_type`, `resource_id`, `outcome`, `details`) — append-only with DB-level `REVOKE UPDATE, DELETE`.
8. `ci_eval_runs` (`run_id PK`, `tenant_id`, `benchmark_id`, `automated_score`, `human_review_status`, `human_reviewed_by`, `checks_json`, `executed_at`)

### Equivalent Firestore Layout
- `tenants/{tenantId}` (config)
- `tenants/{tenantId}/interactions/{interactionId}`
- `tenants/{tenantId}/analyses/{analysisId}`
- `tenants/{tenantId}/actions/{actionId}`
- `tenants/{tenantId}/handoffs/{handoffId}`
- `tenants/{tenantId}/policies/{docId}`
- `tenants/{tenantId}/auditLogs/{auditId}` (rules: `allow update, delete: if false`)
- `tenants/{tenantId}/evalRuns/{runId}`
