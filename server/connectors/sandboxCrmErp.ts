// ============================================================================
// MyMark Conversation Intelligence — Sandbox CRM & ERP Connector
// Clearly marked SANDBOX / DEMO records supporting multi-industry verification
// (Enterprise SaaS, Healthcare, Logistics/Manufacturing, Financial Services)
// with strict verified-ID correlation and zero silent name-only auto-linking.
// ============================================================================

import crypto from 'crypto';
import {
  ConnectorConfigSummary,
  CorrelationResult,
  CrmCustomerRecord,
  CustomerIdentityClaim,
  ErpOperationalRecord,
} from '../../src/types/ci';
import {
  CrmConnector,
  ErpConnector,
  SandboxActionExecutionResult,
  SandboxCaseInput,
} from './types';

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function createSeedCrmRecords(): CrmCustomerRecord[] {
  return [
    // --- Multi-Industry Primary Accounts (Enterprise SaaS, Healthcare, Logistics) ---
    {
      customerId: 'CUST-SAAS-7710',
      accountId: 'ACCT-MERIDIAN-01',
      fullName: 'Priya Nair (Meridian Cloud Systems)',
      maskedPhone: '+91-XXXXXX-4410',
      emailDomain: 'meridiancloud.io',
      segment: 'Enterprise SaaS — Strategic',
      region: 'Bengaluru',
      industry: 'Enterprise SaaS',
      accountOwner: 'Rohan Deshpande',
      lifecycleStage: 'existing_customer',
      activeProducts: ['Enterprise Analytics Suite', 'SSO Identity Bridge'],
      contacts: [
        {
          contactId: 'CNT-7710-1',
          name: 'Priya Nair',
          role: 'VP Engineering',
          emailDomain: 'meridiancloud.io',
          primary: true,
        },
      ],
      openCases: [],
      sourceSystem: 'MyMark Sandbox CRM',
      isSandbox: true,
    },
    {
      customerId: 'CUST-HLTH-6201',
      accountId: 'ACCT-APOLLO-CARE',
      fullName: 'Dr. Karthik Menon (Apollo Care Diagnostics)',
      maskedPhone: '+91-XXXXXX-6201',
      emailDomain: 'apollocarediag.org',
      segment: 'Healthcare Provider Network',
      region: 'Chennai',
      industry: 'Healthcare & HealthTech',
      accountOwner: 'Meenakshi Iyer',
      lifecycleStage: 'existing_customer',
      activeProducts: ['HL7/FHIR Clinical Feed', 'Diagnostic Intake Hub'],
      contacts: [
        {
          contactId: 'CNT-6201-1',
          name: 'Dr. Karthik Menon',
          role: 'Chief Medical Information Officer',
          emailDomain: 'apollocarediag.org',
          primary: true,
        },
      ],
      openCases: [],
      sourceSystem: 'MyMark Sandbox CRM',
      isSandbox: true,
    },
    {
      customerId: 'CUST-MFG-4105',
      accountId: 'ACCT-VANGUARD-LOG',
      fullName: 'Meera Kulkarni (Vanguard Cold-Chain Logistics)',
      maskedPhone: '+91-XXXXXX-4105',
      emailDomain: 'vanguardcoldchain.in',
      segment: 'Logistics & Industrial Supply',
      region: 'Pune',
      industry: 'Logistics & Supply Chain',
      accountOwner: 'Siddharth Joshi',
      lifecycleStage: 'existing_customer',
      activeProducts: ['Cold-Chain Telemetry Freight', 'Priority Port Brokerage'],
      contacts: [
        {
          contactId: 'CNT-4105-1',
          name: 'Meera Kulkarni',
          role: 'Head of Supply Chain Ops',
          emailDomain: 'vanguardcoldchain.in',
          primary: true,
        },
      ],
      openCases: [],
      sourceSystem: 'MyMark Sandbox CRM',
      isSandbox: true,
    },

    // --- Financial Services & Billing QA Fixture Accounts (Preserved for Regression Tests) ---
    {
      customerId: 'CUST-HYD-8842',
      accountId: 'ACCT-HYD-8842',
      fullName: 'Suresh Reddy',
      maskedPhone: '+91-XXXXXX-8842',
      emailDomain: 'reddy-enterprises.in',
      segment: 'Prime Salaried — Existing Customer',
      region: 'Hyderabad',
      industry: 'Banking & Financial Services',
      accountOwner: 'Anita Verma',
      lifecycleStage: 'existing_customer',
      activeProducts: ['Savings Account', 'Personal Loan Application (In Progress)'],
      openCases: [],
      sourceSystem: 'MyMark Sandbox CRM',
      isSandbox: true,
    },
    // Intentionally ambiguous common-name pair (must NOT auto-link on name alone)
    {
      customerId: 'CUST-BLR-3101',
      accountId: 'ACCT-BLR-3101',
      fullName: 'Ramesh Kumar',
      maskedPhone: '+91-XXXXXX-3101',
      emailDomain: 'example-blr.in',
      segment: 'Standard',
      region: 'Bengaluru',
      industry: 'Retail & E-Commerce',
      accountOwner: 'Vikram Nair',
      lifecycleStage: 'existing_customer',
      activeProducts: ['Order Fulfillment Plan'],
      openCases: [],
      sourceSystem: 'MyMark Sandbox CRM',
      isSandbox: true,
    },
    {
      customerId: 'CUST-CHN-3102',
      accountId: 'ACCT-CHN-3102',
      fullName: 'Ramesh Kumar',
      maskedPhone: '+91-XXXXXX-3102',
      emailDomain: 'example-chn.in',
      segment: 'SME Commercial',
      region: 'Chennai',
      industry: 'Enterprise SaaS',
      accountOwner: 'Deepa Krishnan',
      lifecycleStage: 'existing_customer',
      activeProducts: ['Team Workspace Subscription'],
      openCases: [],
      sourceSystem: 'MyMark Sandbox CRM',
      isSandbox: true,
    },
    {
      customerId: 'CUST-MUM-5510',
      accountId: 'ACCT-MUM-5510',
      fullName: 'Ananya Deshmukh',
      maskedPhone: '+91-XXXXXX-5510',
      emailDomain: 'deshmukh-ops.in',
      segment: 'Enterprise Commercial',
      region: 'Mumbai',
      industry: 'Enterprise SaaS',
      accountOwner: 'Rohan Kulkarni',
      lifecycleStage: 'existing_customer',
      activeProducts: ['Enterprise Operations Suite'],
      openCases: [],
      sourceSystem: 'MyMark Sandbox CRM',
      isSandbox: true,
    },
  ];
}

function createSeedErpRecords(): ErpOperationalRecord[] {
  return [
    {
      recordId: 'SUB-SAAS-2026-7710',
      recordType: 'subscription',
      customerId: 'CUST-SAAS-7710',
      productName: 'Enterprise Analytics Suite — SSO Identity Bridge',
      status: 'Incident Open — SAML Assertion Failure (SLA Breached)',
      submittedAt: hoursAgoIso(11),
      promisedSlaHours: 4,
      elapsedHours: 11,
      slaBreached: true,
      pendingItems: ['SAML metadata rotation & Tier-2 incident remediation'],
      lastUpdatedAt: hoursAgoIso(1),
      sourceSystem: 'MyMark Sandbox ERP',
      isSandbox: true,
    },
    {
      recordId: 'CASE-HLTH-2026-6201',
      recordType: 'clinical_case',
      customerId: 'CUST-HLTH-6201',
      productName: 'HL7/FHIR Diagnostic Results Feed',
      status: 'Sync Delayed — Outpatient Lab Feed Queued (SLA Breached)',
      submittedAt: hoursAgoIso(19),
      promisedSlaHours: 8,
      elapsedHours: 19,
      slaBreached: true,
      pendingItems: ['FHIR endpoint schema acknowledgement & replay verification'],
      lastUpdatedAt: hoursAgoIso(2),
      sourceSystem: 'MyMark Sandbox ERP',
      isSandbox: true,
    },
    {
      recordId: 'SHIP-MFG-2026-4105',
      recordType: 'shipment',
      customerId: 'CUST-MFG-4105',
      productName: 'Cold-Chain Consignment — Pune to Chennai Hub',
      status: 'Customs & Reefer Inspection Hold (SLA Breached)',
      submittedAt: hoursAgoIso(28),
      promisedSlaHours: 12,
      elapsedHours: 28,
      slaBreached: true,
      pendingItems: ['Temperature log audit & priority carrier re-dispatch'],
      lastUpdatedAt: hoursAgoIso(3),
      sourceSystem: 'MyMark Sandbox ERP',
      isSandbox: true,
    },
    // Preserved Financial Services & Billing QA Fixture ERP records
    {
      recordId: 'APP-PL-2026-4419',
      applicationId: 'APP-PL-2026-4419',
      recordType: 'application',
      customerId: 'CUST-HYD-8842',
      productName: 'Personal Loan — Salaried Flexi',
      status: 'Document Verification Pending (SLA Breached)',
      submittedAt: hoursAgoIso(96),
      promisedSlaHours: 48,
      elapsedHours: 96,
      slaBreached: true,
      pendingItems: ['Income statement verification queue backlog'],
      lastUpdatedAt: hoursAgoIso(6),
      sourceSystem: 'MyMark Sandbox ERP',
      isSandbox: true,
    },
    {
      recordId: 'ORD-2026-9910',
      recordType: 'invoice',
      customerId: 'CUST-MUM-5510',
      productName: 'Enterprise Operations Suite — Quarterly Invoice',
      status: 'Disputed — Duplicate Auto-Debit Flagged',
      submittedAt: hoursAgoIso(36),
      promisedSlaHours: 24,
      elapsedHours: 36,
      slaBreached: true,
      pendingItems: ['Finance reconciliation sign-off required'],
      lastUpdatedAt: hoursAgoIso(2),
      sourceSystem: 'MyMark Sandbox ERP',
      isSandbox: true,
    },
  ];
}

export class SandboxCrmErpConnector implements CrmConnector, ErpConnector {
  readonly connectorId = 'conn_sandbox_crm_erp';
  readonly name = 'MyMark Sandbox CRM & ERP';
  readonly isSandbox = true;

  private crmRecords: CrmCustomerRecord[] = createSeedCrmRecords();
  private erpRecords: ErpOperationalRecord[] = createSeedErpRecords();
  private createdCases = new Map<string, SandboxActionExecutionResult>();

  resetSandbox(): void {
    this.crmRecords = createSeedCrmRecords();
    this.erpRecords = createSeedErpRecords();
    this.createdCases.clear();
  }

  getCustomerById(customerId: string): CrmCustomerRecord | null {
    return (
      this.crmRecords.find((c) => c.customerId.toUpperCase() === customerId.trim().toUpperCase()) ??
      null
    );
  }

  correlateIdentity(claims: CustomerIdentityClaim): CorrelationResult {
    // 1. Verified Customer ID or Account ID lookup (highest confidence)
    if (claims.customerId || claims.accountId) {
      const normalizedCust = claims.customerId?.trim().toUpperCase();
      const normalizedAcct = claims.accountId?.trim().toUpperCase();
      const match = this.crmRecords.find(
        (c) =>
          (normalizedCust && c.customerId.toUpperCase() === normalizedCust) ||
          (normalizedAcct && c.accountId?.toUpperCase() === normalizedAcct)
      );
      if (match) {
        const erp = this.getOperationalRecordsByCustomer(match.customerId);
        return {
          status: 'matched_verified_id',
          matchStatus: 'matched_verified',
          matchedCustomerId: match.customerId,
          matchedAccountId: match.accountId,
          crmRecord: match,
          erpRecords: erp,
          candidates: [],
          ambiguousCandidates: [],
          correlationExplanation: `Matched deterministically via verified external ID ${claims.customerId || claims.accountId} in MyMark Sandbox CRM.`,
          linkedByRule: 'verified_customer_id',
        };
      }
      return {
        status: 'unmatched_external_id',
        matchStatus: 'unmatched',
        erpRecords: [],
        candidates: [],
        ambiguousCandidates: [],
        correlationExplanation: `External ID ${claims.customerId || claims.accountId} was not found in MyMark Sandbox CRM. Flagged for human verification.`,
        linkedByRule: 'verified_customer_id_not_found',
      };
    }

    // 2. Verified Application / Order / Case / Subscription / Shipment ID lookup via ERP
    const verifiedOpId = claims.applicationId || claims.orderId || claims.caseId;
    if (verifiedOpId) {
      const erpMatch = this.getOperationalRecordById(verifiedOpId);
      if (erpMatch) {
        const crmMatch = this.crmRecords.find((c) => c.customerId === erpMatch.customerId);
        if (crmMatch) {
          return {
            status: 'matched_verified_id',
            matchStatus: 'matched_verified',
            matchedCustomerId: crmMatch.customerId,
            matchedAccountId: crmMatch.accountId,
            crmRecord: crmMatch,
            erpRecords: this.getOperationalRecordsByCustomer(crmMatch.customerId),
            candidates: [],
            ambiguousCandidates: [],
            correlationExplanation: `Matched deterministically via verified operational record ${erpMatch.recordId} -> ${crmMatch.customerId} in MyMark Sandbox ERP/CRM.`,
            linkedByRule: 'verified_erp_record_id',
          };
        }
      }
      return {
        status: 'unmatched_external_id',
        matchStatus: 'unmatched',
        erpRecords: [],
        candidates: [],
        ambiguousCandidates: [],
        correlationExplanation: `Operational record ID ${verifiedOpId} was not found in MyMark Sandbox ERP. Do not infer customer identity.`,
        linkedByRule: 'verified_erp_id_not_found',
      };
    }

    // 3. Name + phoneLast4 composite lookup (never auto-link on common name alone!)
    if (claims.claimedName) {
      const targetName = claims.claimedName.trim().toLowerCase();
      const nameMatches = this.crmRecords.filter((c) =>
        c.fullName.toLowerCase().includes(targetName)
      );

      if (nameMatches.length === 1 && claims.phoneLast4) {
        const only = nameMatches[0];
        if (only.maskedPhone.endsWith(claims.phoneLast4.trim())) {
          return {
            status: 'matched_verified_id',
            matchStatus: 'matched_verified',
            matchedCustomerId: only.customerId,
            matchedAccountId: only.accountId,
            crmRecord: only,
            erpRecords: this.getOperationalRecordsByCustomer(only.customerId),
            candidates: [],
            ambiguousCandidates: [],
            correlationExplanation: `Matched via unique name + verified last-4 phone digits (${claims.phoneLast4}) in MyMark Sandbox CRM.`,
            linkedByRule: 'name_plus_phone_last4',
          };
        }
      }

      if (nameMatches.length >= 1) {
        const mapped = nameMatches.map((m) => ({
          customerId: m.customerId,
          fullName: m.fullName,
          region: m.region,
          maskedPhone: m.maskedPhone,
          matchReason:
            nameMatches.length > 1
              ? 'Multiple records share this name — verified external ID required'
              : 'Name-only match without verified external ID — human verification required',
        }));
        return {
          status: 'ambiguous_multiple_matches',
          matchStatus: 'ambiguous_needs_review',
          erpRecords: [],
          candidates: mapped,
          ambiguousCandidates: mapped,
          correlationExplanation:
            nameMatches.length > 1
              ? `Ambiguous identity: ${nameMatches.length} CRM records match "${claims.claimedName}". Auto-linking blocked; human triage required.`
              : `Unverified name-only match for "${claims.claimedName}". Auto-linking requires a verified Customer ID, Account ID, or operational record ID.`,
          linkedByRule: 'ambiguous_blocked_human_review',
        };
      }
    }

    return {
      status: 'unmatched_external_id',
      matchStatus: 'unmatched',
      erpRecords: [],
      candidates: [],
      ambiguousCandidates: [],
      correlationExplanation:
        'No verified customer ID, account ID, or operational record ID was provided. Interaction kept unlinked pending human verification.',
      linkedByRule: 'no_verified_identifier',
    };
  }

  getOperationalRecordsByCustomer(customerId: string): ErpOperationalRecord[] {
    return this.erpRecords.filter(
      (r) => r.customerId.toUpperCase() === customerId.trim().toUpperCase()
    );
  }

  getOperationalRecordById(recordId: string): ErpOperationalRecord | null {
    return (
      this.erpRecords.find((r) => r.recordId.toUpperCase() === recordId.trim().toUpperCase()) ??
      null
    );
  }

  createSandboxCase(input: SandboxCaseInput): SandboxActionExecutionResult {
    const existing = this.createdCases.get(input.idempotencyKey);
    if (existing) {
      return { ...existing, idempotentReplay: true };
    }

    const refId = `SBX-CASE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();

    if (input.customerId) {
      const cust = this.crmRecords.find((c) => c.customerId === input.customerId);
      if (cust) {
        cust.openCases.unshift({
          caseId: refId,
          subject: input.subject,
          status: 'Open (Sandbox)',
          createdAt: now,
          assignedTeam: input.assignedDepartment,
        });
      }
    }

    const result: SandboxActionExecutionResult = {
      externalReferenceId: refId,
      targetSystem: 'MyMark Sandbox CRM',
      isSandbox: true,
      executedAt: now,
      summary: `Sandbox case ${refId} created in MyMark Sandbox CRM (Queue: ${input.assignedDepartment}, Priority: ${input.priority.toUpperCase()}). No external production system was mutated.`,
      idempotentReplay: false,
    };

    this.createdCases.set(input.idempotencyKey, result);
    return result;
  }

  getAllConnectorConfigs(): ConnectorConfigSummary[] {
    const now = new Date().toISOString();
    return [
      // 1. MyMark CRM
      {
        connectorId: 'conn_mymark_crm',
        name: 'MyMark CRM',
        group: 'mymark_crm',
        category: 'crm',
        status: 'configuration_required',
        environmentLabel: 'Adapter Ready · Sandbox Fallback Active',
        capabilities: [
          'findCustomerByVerifiedId',
          'getCustomerProfile & getContacts',
          'getAccountContext',
          'publishInteractionSummary & publishInteractionInsights',
          'publishApprovedActivity (Approval-Gated)',
        ],
        supportedContracts: [
          'GET /v1/customers/lookup?verifiedId=...',
          'GET /v1/customers/{customerId}/context',
          'POST /v1/activities/publish',
        ],
        endpointSummary: 'Requires MYMARK_CRM_BASE_URL & OAuth2/API credentials',
        lastCheckedAt: now,
        notes:
          'MyMark CRM owns customer master data, contacts, and sales pipeline. Until live API credentials are configured, approved CRM activity publications execute via MyMark CRM (Sandbox) with SBX-CRM-ACT-* references.',
      },
      // 2. MyMark ResolveIQ
      {
        connectorId: 'conn_mymark_resolveiq',
        name: 'MyMark ResolveIQ',
        group: 'mymark_resolveiq',
        category: 'issue_resolution',
        status: 'configuration_required',
        environmentLabel: 'Adapter Ready · Sandbox Handoff Active',
        capabilities: [
          'createIssue (Approval-Gated Evidence Handoff)',
          'getIssueStatus & getIssueReference',
          'addSupportingEvidence',
          'submitPriorityAndSla',
          'receiveResolutionUpdate (Webhook Callback)',
        ],
        supportedContracts: [
          'POST /v1/issues/handoff',
          'GET /v1/issues/{issueRef}/status',
          'POST /v1/issues/{issueRef}/evidence',
        ],
        endpointSummary: 'Requires MYMARK_RESOLVEIQ_BASE_URL & webhook secret',
        lastCheckedAt: now,
        notes:
          'MyMark ResolveIQ owns issue/ticket lifecycle, SLA tracking, and resolution workflows. Conversation Intelligence hands off evidence-backed findings via Sandbox (SBX-RIQ-*) until live ResolveIQ APIs are configured.',
      },
      // 3. MyMark Sandbox CRM & ERP
      {
        connectorId: 'conn_sandbox_crm',
        name: 'MyMark Sandbox CRM & ERP',
        group: 'sandbox_crm_erp',
        category: 'erp',
        status: 'sandbox',
        environmentLabel: 'Sandbox / Demo Environment',
        capabilities: [
          'Verified-ID correlation (Enterprise SaaS, Healthcare, Logistics, Financial Services)',
          'Ambiguity blocking on common names without verified ID',
          'Operational SLA breach verification (Subscriptions, Clinical Feeds, Shipments, Applications)',
          'Idempotent Sandbox CRM activity & ResolveIQ handoff execution',
        ],
        endpointSummary: 'Internal deterministic sandbox store (zero live production writes)',
        lastCheckedAt: now,
        notes:
          'Active sandbox connector powering deterministic end-to-end demonstrations and automated regression tests. All generated IDs carry SBX-* prefixes.',
      },
      // 4. External AI Voice Providers
      {
        connectorId: 'conn_ai_voice_webhooks',
        name: 'External AI Voice Providers',
        group: 'external_ai_voice',
        category: 'ai_voice_provider',
        status: 'configuration_required',
        environmentLabel: 'Inbound Post-Call Webhook Contract Ready',
        capabilities: [
          'Post-call completed transcript ingestion',
          'Speaker-diarized segment normalization',
          'Multilingual & code-mixed transcript detection (EN/HI/TE/TA/KN/ML)',
        ],
        supportedContracts: ['POST /api/ci/webhooks/interaction (HMAC-SHA256 + Timestamp)'],
        endpointSummary: 'Configure outbound webhook in third-party AI voice platform',
        notes:
          'MyMark Conversation Intelligence does not place calls; it ingests completed transcripts from authorized AI voice agents or contact-centre recorders.',
      },
      // 5. Webhook Providers
      {
        connectorId: 'conn_hmac_webhook_gateway',
        name: 'Verified HMAC Webhook Gateway',
        group: 'webhook_providers',
        category: 'webhook',
        status: process.env.WEBHOOK_SIGNING_SECRET?.trim() && process.env.WEBHOOK_SIGNING_SECRET !== 'MY_WEBHOOK_SIGNING_SECRET' ? 'connected' : 'configuration_required',
        environmentLabel: process.env.WEBHOOK_SIGNING_SECRET?.trim() && process.env.WEBHOOK_SIGNING_SECRET !== 'MY_WEBHOOK_SIGNING_SECRET' ? 'Configured · HMAC-SHA256 verification enabled' : 'Configuration required · signing secret not set',
        capabilities: [
          'HMAC-SHA256 raw-body signature verification',
          'Replay-window timestamp enforcement (±300s)',
          'Idempotent duplicate interaction prevention',
          'Automatic PII redaction & prompt-injection isolation at ingest',
        ],
        supportedContracts: [
          'POST /api/ci/webhooks/interaction',
          'Headers: x-mymark-signature, x-mymark-timestamp, x-mymark-tenant',
        ],
        endpointSummary: '/api/ci/webhooks/interaction',
        lastCheckedAt: process.env.WEBHOOK_SIGNING_SECRET?.trim() && process.env.WEBHOOK_SIGNING_SECRET !== 'MY_WEBHOOK_SIGNING_SECRET' ? now : undefined,
        notes: process.env.WEBHOOK_SIGNING_SECRET?.trim() && process.env.WEBHOOK_SIGNING_SECRET !== 'MY_WEBHOOK_SIGNING_SECRET'
          ? 'Inbound webhook endpoint is configured for HMAC verification. Endpoint reachability and provider delivery must be validated separately.'
          : 'Inbound endpoint is available, but signature verification is not configured until WEBHOOK_SIGNING_SECRET is set. Provider delivery is not confirmed.',
      },
      // 6. Future Enterprise Integrations
      {
        connectorId: 'conn_future_enterprise_suite',
        name: 'Future Enterprise Integrations (ERP, RevOps, ProcureIQ, SalesOps IQ)',
        group: 'future_enterprise',
        category: 'ecosystem_future',
        status: 'not_connected',
        environmentLabel: 'Roadmap — Not Connected',
        capabilities: [
          'MyMark ERP live order/subscription telemetry',
          'MyMark RevOps renewal & revenue risk feed',
          'MyMark ProcureIQ vendor SLA intelligence',
          'MyMark SalesOps IQ commercial signal sync',
        ],
        notes:
          'Future MyMark ecosystem capabilities. Clearly marked Not Connected; no live endpoints are claimed or invoked.',
      },
    ];
  }
}

export const sandboxCrmErpConnector = new SandboxCrmErpConnector();
