import crypto from 'crypto';
import {
  ConnectorConfigRecord,
  ConnectorSyncLog,
  CorrelationResult,
  EvidenceReference,
  InteractionRecord,
  SandboxCrmRecord,
  SandboxErpRecord,
} from '../../src/types/ci';
import {
  EnterpriseConnector,
  SandboxCaseCreateRequest,
  SandboxCaseCreateResponse,
} from './types';

function normalizePhone(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export interface PersistedSandboxCase {
  caseId: string;
  tenantId: string;
  idempotencyKey: string;
  customerId: string;
  applicationId?: string;
  interactionId: string;
  title: string;
  description: string;
  department: string;
  queue: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  slaHours: number;
  policyRefs: string[];
  evidenceIds: string[];
  status: 'open';
  createdAt: string;
}

/**
 * Clearly labeled MyMark Sandbox CRM & Sandbox ERP connector.
 * Demonstrates real verified-ID correlation, ambiguity detection (never auto-links on name alone),
 * SLA contradiction checks, and idempotent Sandbox CRM case write-back.
 */
export class SandboxCrmErpConnector implements EnterpriseConnector {
  readonly connectorId = 'conn_sandbox_crm_erp';
  readonly isSandbox = true;

  private crmRecordsByTenant = new Map<string, SandboxCrmRecord[]>();
  private erpRecordsByTenant = new Map<string, SandboxErpRecord[]>();
  private createdCasesByIdempotencyKey = new Map<string, PersistedSandboxCase>();
  private syncLogsByTenant = new Map<string, ConnectorSyncLog[]>();
  private lastHealthByTenant = new Map<string, string>();

  ensureSeeded(tenantId: string): void {
    if (this.crmRecordsByTenant.has(tenantId)) return;

    const now = new Date().toISOString();
    const fourDaysAgo = new Date(Date.now() - 96 * 3600 * 1000).toISOString();
    const twoDaysAgo = new Date(Date.now() - 48 * 3600 * 1000).toISOString();

    const crmSeed: SandboxCrmRecord[] = [
      {
        recordId: 'SBX-CRM-8842',
        tenantId,
        systemName: 'MyMark Sandbox CRM',
        isSandbox: true,
        customerId: 'CUST-HYD-8842',
        customerName: 'Suresh Reddy',
        verifiedPhone: '+91-9848011223',
        verifiedEmail: 'suresh.reddy@sandbox.mymark.local',
        segment: 'Salaried Retail Banking',
        region: 'Hyderabad, Telangana',
        accountStatus: 'Active Applicant',
        ownerDepartment: 'Application Support',
        existingCases: [],
        priorCommitments: [
          'Automated SMS confirmation sent upon document upload promising 48-hour verification update.',
        ],
        updatedAt: now,
      },
      {
        recordId: 'SBX-CRM-3101',
        tenantId,
        systemName: 'MyMark Sandbox CRM',
        isSandbox: true,
        customerId: 'CUST-BLR-3101',
        customerName: 'Ramesh Kumar',
        verifiedPhone: '+91-9900112233',
        verifiedEmail: 'ramesh.k.blr@sandbox.mymark.local',
        segment: 'Retail Customer',
        region: 'Bengaluru, Karnataka',
        accountStatus: 'Active',
        ownerDepartment: 'Customer Support',
        existingCases: [],
        priorCommitments: [],
        updatedAt: now,
      },
      {
        recordId: 'SBX-CRM-3102',
        tenantId,
        systemName: 'MyMark Sandbox CRM',
        isSandbox: true,
        customerId: 'CUST-CHN-3102',
        customerName: 'Ramesh Kumar',
        verifiedPhone: '+91-9840112244',
        verifiedEmail: 'ramesh.k.chn@sandbox.mymark.local',
        segment: 'SME Banking',
        region: 'Chennai, Tamil Nadu',
        accountStatus: 'Active',
        ownerDepartment: 'Customer Support',
        existingCases: [],
        priorCommitments: [],
        updatedAt: now,
      },
      {
        recordId: 'SBX-CRM-5510',
        tenantId,
        systemName: 'MyMark Sandbox CRM',
        isSandbox: true,
        customerId: 'CUST-MUM-5510',
        customerName: 'Ananya Deshmukh',
        verifiedPhone: '+91-9820112255',
        verifiedEmail: 'ananya.d@sandbox.mymark.local',
        segment: 'Enterprise Billing',
        region: 'Mumbai, Maharashtra',
        accountStatus: 'Active Account',
        ownerDepartment: 'Billing & Disputes',
        existingCases: [],
        priorCommitments: [],
        updatedAt: now,
      },
    ];

    const erpSeed: SandboxErpRecord[] = [
      {
        recordId: 'SBX-ERP-4419',
        tenantId,
        systemName: 'MyMark Sandbox ERP',
        isSandbox: true,
        customerId: 'CUST-HYD-8842',
        applicationId: 'APP-PL-2026-4419',
        domain: 'Financial Services — Personal Loans',
        productName: 'Personal Loan — ₹5,00,000 Salaried',
        operationalStatus: 'UNDER_DOCUMENT_VERIFICATION',
        documentsSubmittedAt: fourDaysAgo,
        documentVerificationState: 'All KYC & Salary Slips Received — Pending Verification Queue',
        slaTargetHours: 48,
        elapsedHoursSinceUpdate: 96,
        slaBreached: true,
        lastUpdatedAt: fourDaysAgo,
        notes: 'Documents uploaded 96 hours ago; breached 48-hour SLA without assigned support ticket.',
      },
      {
        recordId: 'SBX-ERP-9910',
        tenantId,
        systemName: 'MyMark Sandbox ERP',
        isSandbox: true,
        customerId: 'CUST-MUM-5510',
        applicationId: 'ORD-2026-9910',
        domain: 'Enterprise Billing & Operations',
        productName: 'Annual Subscription Invoice #INV-2026-9910',
        operationalStatus: 'DUPLICATE_CHARGE_FLAGGED',
        documentsSubmittedAt: twoDaysAgo,
        documentVerificationState: 'Payment Gateway Reconciliation Pending',
        slaTargetHours: 24,
        elapsedHoursSinceUpdate: 36,
        slaBreached: true,
        lastUpdatedAt: twoDaysAgo,
        notes: 'Two identical settlements recorded on card gateway; pending Billing & Disputes review.',
      },
    ];

    this.crmRecordsByTenant.set(tenantId, crmSeed);
    this.erpRecordsByTenant.set(tenantId, erpSeed);
    this.syncLogsByTenant.set(tenantId, []);
    this.lastHealthByTenant.set(tenantId, now);
  }

  getCrmRecords(tenantId: string): SandboxCrmRecord[] {
    this.ensureSeeded(tenantId);
    return this.crmRecordsByTenant.get(tenantId) || [];
  }

  getErpRecords(tenantId: string): SandboxErpRecord[] {
    this.ensureSeeded(tenantId);
    return this.erpRecordsByTenant.get(tenantId) || [];
  }

  getSyncLogs(tenantId: string): ConnectorSyncLog[] {
    this.ensureSeeded(tenantId);
    return this.syncLogsByTenant.get(tenantId) || [];
  }

  private pushLog(tenantId: string, log: ConnectorSyncLog): void {
    const list = this.syncLogsByTenant.get(tenantId) || [];
    list.unshift(log);
    if (list.length > 50) list.pop();
    this.syncLogsByTenant.set(tenantId, list);
  }

  getConfig(tenantId: string): ConnectorConfigRecord {
    this.ensureSeeded(tenantId);
    const crmCount = (this.crmRecordsByTenant.get(tenantId) || []).length;
    const erpCount = (this.erpRecordsByTenant.get(tenantId) || []).length;
    return {
      connectorId: this.connectorId,
      tenantId,
      name: 'MyMark Sandbox CRM & ERP',
      providerType: 'crm',
      status: 'sandbox',
      isSandbox: true,
      scopes: [
        'crm.customers.read (sandbox)',
        'erp.applications.read (sandbox)',
        'crm.cases.write_approved (sandbox)',
      ],
      fieldMappings: [
        { sourceField: 'verifiedIdentifiers.customerId', targetField: 'sandboxCrm.customerId' },
        { sourceField: 'verifiedIdentifiers.applicationId', targetField: 'sandboxErp.applicationId' },
        { sourceField: 'verifiedIdentifiers.phone', targetField: 'sandboxCrm.verifiedPhone' },
        { sourceField: 'proposedAction.payload', targetField: 'sandboxCrm.existingCases[]' },
      ],
      lastHealthCheckAt: this.lastHealthByTenant.get(tenantId),
      lastSuccessfulSyncAt: this.lastHealthByTenant.get(tenantId),
      healthMessage:
        'Sandbox connector operational. Clearly isolated demo data; no live production CRM/ERP credentials configured.',
      availableRecordCount: crmCount + erpCount,
    };
  }

  getAllConnectorConfigs(tenantId: string): ConnectorConfigRecord[] {
    this.ensureSeeded(tenantId);
    const sandboxCrm: ConnectorConfigRecord = {
      ...this.getConfig(tenantId),
      connectorId: 'conn_sandbox_crm',
      name: 'MyMark Sandbox CRM',
      providerType: 'crm',
      availableRecordCount: (this.crmRecordsByTenant.get(tenantId) || []).length,
    };
    const sandboxErp: ConnectorConfigRecord = {
      connectorId: 'conn_sandbox_erp',
      tenantId,
      name: 'MyMark Sandbox ERP',
      providerType: 'erp',
      status: 'sandbox',
      isSandbox: true,
      scopes: ['erp.applications.read (sandbox)', 'erp.sla_status.read (sandbox)'],
      fieldMappings: [
        { sourceField: 'verifiedIdentifiers.applicationId', targetField: 'sandboxErp.applicationId' },
        { sourceField: 'sandboxErp.slaBreached', targetField: 'analysis.operationalSignals' },
      ],
      lastHealthCheckAt: this.lastHealthByTenant.get(tenantId),
      lastSuccessfulSyncAt: this.lastHealthByTenant.get(tenantId),
      healthMessage:
        'Sandbox ERP operational for application status, document submission timestamps, and SLA verification.',
      availableRecordCount: (this.erpRecordsByTenant.get(tenantId) || []).length,
    };

    const notConnected = (
      connectorId: string,
      name: string,
      scopes: string[]
    ): ConnectorConfigRecord => ({
      connectorId,
      tenantId,
      name,
      providerType: 'mymark_suite',
      status: 'not_connected',
      isSandbox: false,
      scopes,
      fieldMappings: [],
      healthMessage:
        'Not Connected — Future MyMark ecosystem contract only. No live external credentials or sync active.',
      availableRecordCount: 0,
    });

    return [
      sandboxCrm,
      sandboxErp,
      notConnected('conn_mymark_erp', 'MyMark ERP (Future Contract)', ['erp.orders.read', 'erp.workflows.sync']),
      notConnected('conn_mymark_revops', 'MyMark RevOps (Future Contract)', ['revops.pipeline.read', 'revops.signals.write']),
      notConnected('conn_mymark_procureiq', 'MyMark ProcureIQ (Future Contract)', ['procurement.tickets.read']),
      notConnected('conn_mymark_salesops', 'MyMark SalesOps IQ (Future Contract)', ['salesops.leads.write_approved']),
    ];
  }

  healthCheck(tenantId: string): {
    healthy: boolean;
    message: string;
    checkedAt: string;
    log: ConnectorSyncLog;
  } {
    this.ensureSeeded(tenantId);
    const checkedAt = new Date().toISOString();
    this.lastHealthByTenant.set(tenantId, checkedAt);
    const crmCount = (this.crmRecordsByTenant.get(tenantId) || []).length;
    const erpCount = (this.erpRecordsByTenant.get(tenantId) || []).length;
    const message = `Sandbox CRM (${crmCount} records) and Sandbox ERP (${erpCount} records) passed local connectivity check.`;
    const log: ConnectorSyncLog = {
      logId: `syn_${crypto.randomBytes(4).toString('hex')}`,
      tenantId,
      connectorId: this.connectorId,
      connectorName: 'MyMark Sandbox CRM & ERP',
      operation: 'health_check',
      status: 'succeeded',
      detail: message,
      timestamp: checkedAt,
    };
    this.pushLog(tenantId, log);
    return { healthy: true, message, checkedAt, log };
  }

  /**
   * Correlates an interaction strictly by verified identifiers (customerId, applicationId, phone, email).
   * NEVER auto-links by customer name alone — surfaces ambiguous_needs_review instead.
   */
  correlateInteraction(
    interaction: InteractionRecord,
    transcriptText: string
  ): {
    correlation: CorrelationResult;
    evidenceItems: EvidenceReference[];
    log: ConnectorSyncLog;
  } {
    this.ensureSeeded(interaction.tenantId);
    const now = new Date().toISOString();
    const crmList = this.crmRecordsByTenant.get(interaction.tenantId) || [];
    const erpList = this.erpRecordsByTenant.get(interaction.tenantId) || [];

    const ids = interaction.verifiedIdentifiers || {};
    let matchedCrm: SandboxCrmRecord | undefined;
    let matchedIdType: CorrelationResult['matchedIdentifierType'];
    let matchedIdValue: string | undefined;

    // 1. Exact customerId match
    if (ids.customerId) {
      matchedCrm = crmList.find((r) => r.customerId === ids.customerId);
      if (matchedCrm) {
        matchedIdType = 'customerId';
        matchedIdValue = ids.customerId;
      }
    }

    // 2. Exact applicationId or orderId via ERP -> CRM
    if (!matchedCrm && (ids.applicationId || ids.orderId)) {
      const targetAppId = ids.applicationId || ids.orderId;
      const erpMatch = erpList.find((e) => e.applicationId === targetAppId);
      if (erpMatch) {
        matchedCrm = crmList.find((r) => r.customerId === erpMatch.customerId);
        if (matchedCrm) {
          matchedIdType = 'applicationId';
          matchedIdValue = targetAppId;
        }
      }
    }

    // 3. Verified phone match
    if (!matchedCrm && ids.phone) {
      const targetPhone = normalizePhone(ids.phone);
      const phoneMatches = crmList.filter((r) => normalizePhone(r.verifiedPhone) === targetPhone);
      if (phoneMatches.length === 1) {
        matchedCrm = phoneMatches[0];
        matchedIdType = 'phone';
        matchedIdValue = ids.phone;
      }
    }

    // 4. Verified email match
    if (!matchedCrm && ids.email) {
      const targetEmail = ids.email.toLowerCase();
      const emailMatches = crmList.filter((r) => r.verifiedEmail.toLowerCase() === targetEmail);
      if (emailMatches.length === 1) {
        matchedCrm = emailMatches[0];
        matchedIdType = 'email';
        matchedIdValue = ids.email;
      }
    }

    const evidenceItems: EvidenceReference[] = [];
    const contradictions: string[] = [];
    const missingDataNotes: string[] = [];

    if (!matchedCrm) {
      // Check if customer name matches one or more records — NEVER auto-link on name alone!
      const candidateName = (interaction.customerName || '').trim().toLowerCase();
      const nameCandidates = candidateName
        ? crmList.filter((r) => r.customerName.toLowerCase() === candidateName)
        : [];

      if (nameCandidates.length > 0) {
        const correlation: CorrelationResult = {
          matchStatus: 'ambiguous_needs_review',
          erpRecords: [],
          ambiguousCandidates: nameCandidates.map((c) => ({
            customerId: c.customerId,
            customerName: c.customerName,
            region: c.region,
          })),
          contradictions: [],
          missingDataNotes: [
            `No verified identifier (customerId, applicationId, phone, or email) matched. Found ${nameCandidates.length} Sandbox CRM record(s) sharing the name "${interaction.customerName}". Automatic linking is prohibited without a verified identifier; routed for human identity verification.`,
          ],
          requiresHumanReview: true,
          evidenceIds: [],
          retrievedAt: now,
        };
        const log: ConnectorSyncLog = {
          logId: `syn_${crypto.randomBytes(4).toString('hex')}`,
          tenantId: interaction.tenantId,
          connectorId: this.connectorId,
          connectorName: 'MyMark Sandbox CRM & ERP',
          operation: 'context_lookup',
          status: 'succeeded',
          detail: `Ambiguous name-only match for "${interaction.customerName}" (${nameCandidates.length} candidate(s)); blocked auto-link and flagged for human review.`,
          timestamp: now,
        };
        this.pushLog(interaction.tenantId, log);
        return { correlation, evidenceItems, log };
      }

      const correlation: CorrelationResult = {
        matchStatus: 'not_found',
        erpRecords: [],
        contradictions: [],
        missingDataNotes: [
          'No matching customer record found in MyMark Sandbox CRM using verified identifiers.',
        ],
        requiresHumanReview: false,
        evidenceIds: [],
        retrievedAt: now,
      };
      const log: ConnectorSyncLog = {
        logId: `syn_${crypto.randomBytes(4).toString('hex')}`,
        tenantId: interaction.tenantId,
        connectorId: this.connectorId,
        connectorName: 'MyMark Sandbox CRM & ERP',
        operation: 'context_lookup',
        status: 'succeeded',
        detail: `No Sandbox CRM match for interaction ${interaction.interactionId}.`,
        timestamp: now,
      };
      this.pushLog(interaction.tenantId, log);
      return { correlation, evidenceItems, log };
    }

    // Verified match found — gather CRM + ERP evidence
    const erpRecords = erpList.filter((e) => e.customerId === matchedCrm!.customerId);

    const crmEvidenceId = `ev_crm_${crypto
      .createHash('sha1')
      .update(`${interaction.interactionId}:${matchedCrm.recordId}`)
      .digest('hex')
      .slice(0, 8)}`;

    evidenceItems.push({
      evidenceId: crmEvidenceId,
      interactionId: interaction.interactionId,
      tenantId: interaction.tenantId,
      sourceType: 'crm_record',
      classification: 'crm_erp_recorded',
      verificationStatus: 'verified',
      label: `Sandbox CRM ${matchedCrm.customerId} (${matchedCrm.customerName})`,
      excerpt: `Account Status: ${matchedCrm.accountStatus}; Owner Dept: ${matchedCrm.ownerDepartment}; Open Cases: ${matchedCrm.existingCases.length}; Verified via ${matchedIdType}=${matchedIdValue}.`,
      externalSystem: matchedCrm.systemName,
      externalRecordId: matchedCrm.recordId,
      externalField: 'accountStatus,existingCases',
      retrievedAt: now,
    });

    const evidenceIds = [crmEvidenceId];

    for (const erp of erpRecords) {
      const erpEvId = `ev_erp_${crypto
        .createHash('sha1')
        .update(`${interaction.interactionId}:${erp.recordId}`)
        .digest('hex')
        .slice(0, 8)}`;
      evidenceItems.push({
        evidenceId: erpEvId,
        interactionId: interaction.interactionId,
        tenantId: interaction.tenantId,
        sourceType: 'erp_record',
        classification: 'crm_erp_recorded',
        verificationStatus: 'verified',
        label: `Sandbox ERP ${erp.applicationId} (${erp.operationalStatus})`,
        excerpt: `${erp.productName} | Status: ${erp.operationalStatus} | ${erp.documentVerificationState || erp.notes} | Elapsed: ${erp.elapsedHoursSinceUpdate}h vs ${erp.slaTargetHours}h SLA (${erp.slaBreached ? 'SLA BREACHED' : 'Within SLA'}).`,
        externalSystem: erp.systemName,
        externalRecordId: erp.applicationId,
        externalField: 'operationalStatus,slaBreached,elapsedHoursSinceUpdate',
        retrievedAt: now,
      });
      evidenceIds.push(erpEvId);

      // Check for transcript vs ERP contradictions
      if (
        /already approved|loan approved|sanctioned/i.test(transcriptText) &&
        erp.operationalStatus === 'UNDER_DOCUMENT_VERIFICATION'
      ) {
        contradictions.push(
          `Transcript mentions approval, but Sandbox ERP record ${erp.applicationId} shows status "${erp.operationalStatus}" (not approved).`
        );
      }
      if (erp.slaBreached) {
        contradictions.push(
          `SLA Breach Verified: Sandbox ERP ${erp.applicationId} shows ${erp.elapsedHoursSinceUpdate}h elapsed since last update against ${erp.slaTargetHours}h policy SLA, with ${matchedCrm.existingCases.length} open support case(s) in CRM.`
        );
      }
    }

    if (erpRecords.length === 0) {
      missingDataNotes.push(
        `Customer ${matchedCrm.customerId} matched in Sandbox CRM, but no active application or order record was found in Sandbox ERP.`
      );
    }

    const correlation: CorrelationResult = {
      matchStatus: 'matched_verified',
      matchedIdentifierType: matchedIdType,
      matchedIdentifierValue: matchedIdValue,
      crmRecord: matchedCrm,
      erpRecords,
      contradictions,
      missingDataNotes,
      requiresHumanReview: false,
      evidenceIds,
      retrievedAt: now,
    };

    const log: ConnectorSyncLog = {
      logId: `syn_${crypto.randomBytes(4).toString('hex')}`,
      tenantId: interaction.tenantId,
      connectorId: this.connectorId,
      connectorName: 'MyMark Sandbox CRM & ERP',
      operation: 'context_lookup',
      status: 'succeeded',
      externalRecordId: matchedCrm.recordId,
      detail: `Verified match on ${matchedIdType}=${matchedIdValue} → CRM ${matchedCrm.customerId} + ${erpRecords.length} ERP record(s).`,
      timestamp: now,
    };
    this.pushLog(interaction.tenantId, log);

    return { correlation, evidenceItems, log };
  }

  /**
   * Idempotent write-back to MyMark Sandbox CRM creating a confirmed support case.
   * Returns an externalRecordId (`SBX-CASE-...`) and prevents duplicate case creation
   * if invoked repeatedly with the same idempotencyKey.
   */
  createSandboxCase(request: SandboxCaseCreateRequest): SandboxCaseCreateResponse {
    this.ensureSeeded(request.tenantId);

    const existing = this.createdCasesByIdempotencyKey.get(request.idempotencyKey);
    if (existing) {
      const log: ConnectorSyncLog = {
        logId: `syn_${crypto.randomBytes(4).toString('hex')}`,
        tenantId: request.tenantId,
        connectorId: 'conn_sandbox_crm',
        connectorName: 'MyMark Sandbox CRM',
        operation: 'write_back_case',
        status: 'succeeded',
        externalRecordId: existing.caseId,
        detail: `Idempotency guard prevented duplicate Sandbox CRM case creation; returned existing ${existing.caseId}.`,
        timestamp: new Date().toISOString(),
      };
      this.pushLog(request.tenantId, log);
      return {
        externalRecordId: existing.caseId,
        targetSystem: 'MyMark Sandbox CRM',
        status: 'completed',
        duplicatePrevented: true,
        summary: `Duplicate execution prevented by idempotency key. Existing confirmed Sandbox CRM case: ${existing.caseId}.`,
        createdAt: existing.createdAt,
      };
    }

    const createdAt = new Date().toISOString();
    const caseId = `SBX-CASE-${crypto
      .createHash('sha1')
      .update(`${request.idempotencyKey}:${createdAt}`)
      .digest('hex')
      .slice(0, 6)
      .toUpperCase()}`;

    const newCase: PersistedSandboxCase = {
      caseId,
      tenantId: request.tenantId,
      idempotencyKey: request.idempotencyKey,
      customerId: request.customerId,
      applicationId: request.applicationId,
      interactionId: request.interactionId,
      title: request.title,
      description: request.description,
      department: request.department,
      queue: request.queue,
      priority: request.priority,
      slaHours: request.slaHours,
      policyRefs: request.policyRefs,
      evidenceIds: request.evidenceIds,
      status: 'open',
      createdAt,
    };

    this.createdCasesByIdempotencyKey.set(request.idempotencyKey, newCase);

    const crmList = this.crmRecordsByTenant.get(request.tenantId) || [];
    const crmRecord = crmList.find((r) => r.customerId === request.customerId);
    if (crmRecord) {
      crmRecord.existingCases.unshift({
        caseId,
        title: request.title,
        status: 'open',
        department: request.department,
        createdAt,
      });
      crmRecord.updatedAt = createdAt;
    }

    const log: ConnectorSyncLog = {
      logId: `syn_${crypto.randomBytes(4).toString('hex')}`,
      tenantId: request.tenantId,
      connectorId: 'conn_sandbox_crm',
      connectorName: 'MyMark Sandbox CRM',
      operation: 'write_back_case',
      status: 'succeeded',
      externalRecordId: caseId,
      detail: `Created Sandbox CRM case ${caseId} in queue "${request.queue}" (${request.department}) for ${request.customerId}.`,
      timestamp: createdAt,
    };
    this.pushLog(request.tenantId, log);

    return {
      externalRecordId: caseId,
      targetSystem: 'MyMark Sandbox CRM',
      status: 'completed',
      duplicatePrevented: false,
      summary: `Confirmed Sandbox CRM case ${caseId} created in "${request.queue}" (${request.department}) with ${request.slaHours}h SLA.`,
      createdAt,
    };
  }
}

export const sandboxCrmErpConnector = new SandboxCrmErpConnector();
