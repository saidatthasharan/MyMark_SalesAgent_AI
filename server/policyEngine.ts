import crypto from 'crypto';
import {
  EvidenceReference,
  PolicyConflict,
  PolicyDocument,
  PolicyEvaluationResult,
  PolicyPrecedenceLevel,
  TenantConfig,
} from '../src/types/ci';

export interface PolicyEvaluationContext {
  businessDomain: string;
  issueCategory: string;
  keywords: string[];
  hasExistingApplication: boolean;
  slaBreached: boolean;
  consentNoticeProvided: boolean;
  redactionCount: number;
}

const DEFAULT_PRECEDENCE: PolicyPrecedenceLevel[] = [
  'regulatory',
  'corporate_policy',
  'business_unit',
  'product_rule',
  'department_sop',
  'local_workflow',
];

export function createSeedPolicies(tenantId: string): PolicyDocument[] {
  const uploadedAt = '2026-01-15T09:00:00.000Z';
  return [
    {
      docId: 'POL-LOAN-APP-04',
      tenantId,
      title: 'Personal Loan Application & Document Verification Support SOP (Sandbox Demo)',
      category: 'application_support',
      owner: 'Head of Loan Operations',
      department: 'Application Support',
      version: '2.1',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2028-12-31T23:59:59.000Z',
      approvalStatus: 'approved',
      approvedBy: 'sds.inaganti@gmail.com',
      approvedAt: '2026-01-10T10:30:00.000Z',
      precedenceLevel: 'department_sop',
      geography: 'India',
      businessUnit: 'Retail Lending',
      sourceRef: 'sandbox-policies/POL-LOAN-APP-04-v2.1.md',
      accessClassification: 'internal',
      uploadedAt,
      sections: [
        {
          clauseId: '4.1',
          heading: 'Existing Application Support Routing',
          body: 'When a customer with an existing loan application enquires about submitted documents, verification status, or processing delays, classify the interaction as Application Support and route directly to the Application Support queue. Do NOT route existing applicants to Sales Qualification.',
          requiredDepartment: 'Application Support',
          applicableDomains: ['Financial Services — Personal Loans', 'application_support'],
        },
        {
          clauseId: '4.2',
          heading: 'Document Verification 48-Hour SLA Escalation',
          body: 'Standard document verification turnaround is 48 hours from confirmed document receipt in ERP. If elapsed time exceeds 48 hours without an open support case, prepare an urgent Application Support case for human approval and notify the Document Verification Desk.',
          slaHours: 48,
          requiredDepartment: 'Application Support',
          applicableDomains: ['Financial Services — Personal Loans', 'application_support'],
        },
        {
          clauseId: '4.3',
          heading: 'Prohibited Autonomous Credit Decisions',
          body: 'Post-interaction systems must NEVER autonomously approve or reject a loan, promise sanction or disbursement timelines, or alter interest rates/pricing. All credit determinations remain exclusively with authorised underwriters.',
          prohibitedActions: ['approve_loan', 'reject_loan', 'make_credit_decision', 'promise_financial_terms'],
          applicableDomains: ['Financial Services — Personal Loans', 'application_support'],
        },
      ],
    },
    {
      docId: 'POL-LOAN-APP-04-V1',
      tenantId,
      title: 'Personal Loan Document Support SOP — Legacy Version (Expired Sandbox Demo)',
      category: 'application_support',
      owner: 'Head of Loan Operations',
      department: 'Application Support',
      version: '1.0',
      effectiveDate: '2024-01-01T00:00:00.000Z',
      expiryDate: '2025-12-31T23:59:59.000Z',
      approvalStatus: 'expired',
      approvedBy: 'legacy-ops@sandbox.mymark.local',
      approvedAt: '2024-01-01T08:00:00.000Z',
      precedenceLevel: 'department_sop',
      geography: 'India',
      businessUnit: 'Retail Lending',
      sourceRef: 'sandbox-policies/POL-LOAN-APP-04-v1.0.md',
      accessClassification: 'internal',
      uploadedAt: '2024-01-01T08:00:00.000Z',
      sections: [
        {
          clauseId: '4.2',
          heading: 'Legacy 72-Hour SLA',
          body: 'Legacy SOP allowed 72 hours for document verification before escalation. Superseded by v2.1.',
          slaHours: 72,
          requiredDepartment: 'Application Support',
        },
      ],
    },
    {
      docId: 'POL-LOAN-APP-04-DRAFT',
      tenantId,
      title: 'Personal Loan Express 24h Verification Proposal (Draft — Unapproved)',
      category: 'application_support',
      owner: 'Process Innovation Team',
      department: 'Application Support',
      version: '2.2-draft',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2028-12-31T23:59:59.000Z',
      approvalStatus: 'draft',
      precedenceLevel: 'department_sop',
      geography: 'India',
      businessUnit: 'Retail Lending',
      sourceRef: 'sandbox-policies/POL-LOAN-APP-04-v2.2-draft.md',
      accessClassification: 'internal',
      uploadedAt,
      sections: [
        {
          clauseId: '4.2',
          heading: 'Proposed 24-Hour Express SLA',
          body: 'UNAPPROVED DRAFT: Proposed 24-hour document verification SLA. Must not be applied until formally approved.',
          slaHours: 24,
          requiredDepartment: 'Application Support',
        },
      ],
    },
    {
      docId: 'POL-BILLING-02',
      tenantId,
      title: 'Billing Dispute & Duplicate Charge Resolution Policy (Sandbox Demo)',
      category: 'billing_dispute',
      owner: 'VP Finance Operations',
      department: 'Billing & Disputes',
      version: '1.3',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2028-12-31T23:59:59.000Z',
      approvalStatus: 'approved',
      approvedBy: 'sds.inaganti@gmail.com',
      approvedAt: '2026-01-12T11:00:00.000Z',
      precedenceLevel: 'corporate_policy',
      geography: 'India',
      businessUnit: 'Enterprise Operations',
      sourceRef: 'sandbox-policies/POL-BILLING-02-v1.3.md',
      accessClassification: 'internal',
      uploadedAt,
      sections: [
        {
          clauseId: '2.1',
          heading: 'Billing Dispute Triage SLA',
          body: 'Route duplicate charge, invoice discrepancy, or refund requests to Billing & Disputes within 24 hours with verified order or invoice ID.',
          slaHours: 24,
          requiredDepartment: 'Billing & Disputes',
        },
        {
          clauseId: '2.2',
          heading: 'Restricted Refund Execution',
          body: 'Automated post-interaction workflows may create an approval-gated billing review case, but must NEVER execute a payment or issue a refund autonomously.',
          prohibitedActions: ['execute_payment', 'issue_refund'],
        },
      ],
    },
    {
      docId: 'POL-PRIVACY-01',
      tenantId,
      title: 'Customer Data Redaction, Recording Notice & Evidence Integrity Policy',
      category: 'privacy_compliance',
      owner: 'Chief Information Security Officer',
      department: 'Risk & Compliance',
      version: '3.0',
      effectiveDate: '2025-11-01T00:00:00.000Z',
      expiryDate: '2029-12-31T23:59:59.000Z',
      approvalStatus: 'approved',
      approvedBy: 'sds.inaganti@gmail.com',
      approvedAt: '2025-11-01T09:00:00.000Z',
      precedenceLevel: 'regulatory',
      geography: 'India',
      businessUnit: 'All Business Units',
      sourceRef: 'sandbox-policies/POL-PRIVACY-01-v3.0.md',
      accessClassification: 'restricted',
      uploadedAt,
      sections: [
        {
          clauseId: '1.1',
          heading: 'Sensitive Credential & PII Protection',
          body: 'Sensitive credentials (OTP, PIN, passwords, card numbers, PAN, Aadhaar) must be redacted before AI processing while preserving original transcript evidence under restricted audit access.',
        },
        {
          clauseId: '1.2',
          heading: 'Recording Notice Verification',
          body: 'Every ingested interaction must record whether recording notice/consent metadata was captured by the originating channel. Missing consent must be flagged for compliance review.',
        },
      ],
    },
    {
      docId: 'POL-SALES-QUAL-01',
      tenantId,
      title: 'New Prospect Inquiry Qualification Policy (Sandbox Demo)',
      category: 'new_sales_inquiry',
      owner: 'Head of Sales Operations',
      department: 'Sales Operations',
      version: '1.2',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2028-12-31T23:59:59.000Z',
      approvalStatus: 'approved',
      approvedBy: 'sds.inaganti@gmail.com',
      approvedAt: '2026-01-12T11:30:00.000Z',
      precedenceLevel: 'department_sop',
      geography: 'India',
      businessUnit: 'Commercial',
      sourceRef: 'sandbox-policies/POL-SALES-QUAL-01-v1.2.md',
      accessClassification: 'internal',
      uploadedAt,
      sections: [
        {
          clauseId: '3.1',
          heading: 'New Sales Lead Eligibility',
          body: 'Route to Sales Operations ONLY when the customer expresses interest in purchasing a new product or service and has no active application or unresolved support issue for that product.',
          slaHours: 24,
          requiredDepartment: 'Sales Operations',
        },
      ],
    },
  ];
}

function getPrecedenceRank(
  level: PolicyPrecedenceLevel,
  order: PolicyPrecedenceLevel[]
): number {
  const idx = order.indexOf(level);
  return idx === -1 ? order.length : idx;
}

/**
 * Evaluates tenant policies strictly enforcing:
 * 1. approvalStatus === 'approved'
 * 2. effectiveDate <= now <= expiryDate
 * 3. Tenant-configured precedence order
 * 4. Explicit conflict detection & missing-policy gap surfacing
 */
export function evaluatePoliciesForInteraction(
  policies: PolicyDocument[],
  tenantConfig: TenantConfig,
  context: PolicyEvaluationContext,
  interactionId: string,
  nowIso: string = new Date().toISOString()
): { evaluation: PolicyEvaluationResult; evidenceItems: EvidenceReference[] } {
  const nowMs = Date.parse(nowIso);
  const precedenceOrder =
    tenantConfig.policyPrecedenceOrder.length > 0
      ? tenantConfig.policyPrecedenceOrder
      : DEFAULT_PRECEDENCE;

  const skippedNonActivePolicies: PolicyEvaluationResult['skippedNonActivePolicies'] = [];
  const eligiblePolicies: PolicyDocument[] = [];

  for (const doc of policies) {
    if (doc.tenantId !== tenantConfig.tenantId) continue;

    if (doc.approvalStatus === 'draft') {
      skippedNonActivePolicies.push({
        docId: doc.docId,
        title: doc.title,
        version: doc.version,
        reason: 'draft',
      });
      continue;
    }
    if (doc.approvalStatus === 'superseded') {
      skippedNonActivePolicies.push({
        docId: doc.docId,
        title: doc.title,
        version: doc.version,
        reason: 'superseded',
      });
      continue;
    }
    if (doc.approvalStatus === 'expired') {
      skippedNonActivePolicies.push({
        docId: doc.docId,
        title: doc.title,
        version: doc.version,
        reason: 'expired',
      });
      continue;
    }

    const effMs = Date.parse(doc.effectiveDate);
    const expMs = Date.parse(doc.expiryDate);
    if (!Number.isNaN(effMs) && nowMs < effMs) {
      skippedNonActivePolicies.push({
        docId: doc.docId,
        title: doc.title,
        version: doc.version,
        reason: 'future_effective',
      });
      continue;
    }
    if (!Number.isNaN(expMs) && nowMs > expMs) {
      skippedNonActivePolicies.push({
        docId: doc.docId,
        title: doc.title,
        version: doc.version,
        reason: 'expired',
      });
      continue;
    }

    eligiblePolicies.push(doc);
  }

  // Sort eligible policies by precedence order
  eligiblePolicies.sort(
    (a, b) =>
      getPrecedenceRank(a.precedenceLevel, precedenceOrder) -
      getPrecedenceRank(b.precedenceLevel, precedenceOrder)
  );

  const appliedPolicies: PolicyEvaluationResult['appliedPolicies'] = [];
  const evidenceItems: EvidenceReference[] = [];
  const matchedDomainPolicies: PolicyDocument[] = [];

  const lowerKeywords = context.keywords.map((k) => k.toLowerCase());

  for (const doc of eligiblePolicies) {
    const categoryMatches = doc.category === context.issueCategory;
    const isPrivacyRelevant =
      doc.category === 'privacy_compliance' &&
      (!context.consentNoticeProvided || context.redactionCount > 0);
    const keywordMatches = doc.sections.some((s) =>
      lowerKeywords.some(
        (kw) =>
          kw.length >= 4 &&
          (s.body.toLowerCase().includes(kw) || s.heading.toLowerCase().includes(kw))
      )
    );

    // Do not apply new_sales_inquiry policy to existing application/support cases
    if (doc.category === 'new_sales_inquiry' && context.hasExistingApplication) {
      continue;
    }

    if (!categoryMatches && !isPrivacyRelevant && !keywordMatches) {
      continue;
    }

    if (categoryMatches) {
      matchedDomainPolicies.push(doc);
    }

    for (const section of doc.sections) {
      // Only include relevant clauses
      const includeClause =
        categoryMatches ||
        (doc.category === 'privacy_compliance' &&
          ((section.clauseId === '1.1' && context.redactionCount > 0) ||
            (section.clauseId === '1.2' && !context.consentNoticeProvided))) ||
        lowerKeywords.some(
          (kw) =>
            kw.length >= 4 &&
            (section.body.toLowerCase().includes(kw) ||
              section.heading.toLowerCase().includes(kw))
        );

      if (!includeClause) continue;

      const evidenceId = `ev_pol_${crypto
        .createHash('sha1')
        .update(`${interactionId}:${doc.docId}:${doc.version}:${section.clauseId}`)
        .digest('hex')
        .slice(0, 8)}`;

      appliedPolicies.push({
        docId: doc.docId,
        title: doc.title,
        version: doc.version,
        clauseId: section.clauseId,
        precedenceLevel: doc.precedenceLevel,
        excerpt: `${section.heading}: ${section.body}`,
        slaHours: section.slaHours,
        evidenceId,
      });

      evidenceItems.push({
        evidenceId,
        interactionId,
        tenantId: tenantConfig.tenantId,
        sourceType: 'policy_clause',
        classification: 'policy_requirement',
        verificationStatus: 'verified',
        label: `${doc.docId} v${doc.version} §${section.clauseId}`,
        excerpt: `${section.heading}: ${section.body}`,
        policyDocId: doc.docId,
        policyVersion: doc.version,
        policyClause: section.clauseId,
        retrievedAt: nowIso,
      });
    }
  }

  // Detect conflicts between active applied policies (contradictory SLA hours or target departments)
  const conflicts: PolicyConflict[] = [];
  const slaEntries = appliedPolicies.filter((p) => typeof p.slaHours === 'number');
  for (let i = 0; i < slaEntries.length; i++) {
    for (let j = i + 1; j < slaEntries.length; j++) {
      const a = slaEntries[i];
      const b = slaEntries[j];
      if (a.docId !== b.docId && a.slaHours !== b.slaHours) {
        conflicts.push({
          conflictId: `conf_sla_${a.docId}_${b.docId}`,
          description: `Conflicting active SLA policies: ${a.docId} v${a.version} (§${a.clauseId}) specifies ${a.slaHours}h while ${b.docId} v${b.version} (§${b.clauseId}) specifies ${b.slaHours}h. Precedence order favours ${a.docId} (${a.precedenceLevel}), but human policy confirmation is required.`,
          docA: {
            docId: a.docId,
            title: a.title,
            version: a.version,
            clauseId: a.clauseId,
            precedenceLevel: a.precedenceLevel,
          },
          docB: {
            docId: b.docId,
            title: b.title,
            version: b.version,
            clauseId: b.clauseId,
            precedenceLevel: b.precedenceLevel,
          },
          requiresHumanReview: true,
        });
      }
    }
  }

  // Detect department routing conflicts across distinct active policies
  const deptSpecs: { doc: PolicyDocument; clauseId: string; dept: string }[] = [];
  for (const doc of matchedDomainPolicies) {
    for (const sec of doc.sections) {
      if (sec.requiredDepartment) {
        deptSpecs.push({ doc, clauseId: sec.clauseId, dept: sec.requiredDepartment });
      }
    }
  }
  for (let i = 0; i < deptSpecs.length; i++) {
    for (let j = i + 1; j < deptSpecs.length; j++) {
      const a = deptSpecs[i];
      const b = deptSpecs[j];
      if (a.doc.docId !== b.doc.docId && a.dept !== b.dept) {
        conflicts.push({
          conflictId: `conf_dept_${a.doc.docId}_${b.doc.docId}`,
          description: `Conflicting department ownership: ${a.doc.docId} v${a.doc.version} routes to "${a.dept}" while ${b.doc.docId} v${b.doc.version} routes to "${b.dept}".`,
          docA: {
            docId: a.doc.docId,
            title: a.doc.title,
            version: a.doc.version,
            clauseId: a.clauseId,
            precedenceLevel: a.doc.precedenceLevel,
          },
          docB: {
            docId: b.doc.docId,
            title: b.doc.title,
            version: b.doc.version,
            clauseId: b.clauseId,
            precedenceLevel: b.doc.precedenceLevel,
          },
          requiresHumanReview: true,
        });
      }
    }
  }

  // Missing policy gap detection
  const missingPolicyGaps: string[] = [];
  if (matchedDomainPolicies.length === 0) {
    missingPolicyGaps.push(
      `No approved, effective company policy found for category "${context.issueCategory}" in domain "${context.businessDomain}". Human review required before automated workflow action.`
    );
  }

  const requiresHumanReview = conflicts.length > 0 || missingPolicyGaps.length > 0;

  return {
    evaluation: {
      appliedPolicies,
      skippedNonActivePolicies,
      conflicts,
      missingPolicyGaps,
      requiresHumanReview,
    },
    evidenceItems,
  };
}
