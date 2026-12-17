// ============================================================================
// MyMark Conversation Intelligence — Company Policy & Knowledge Engine
// Enforces:
//   - Only APPROVED policies within valid effective/expiry dates are applied
//   - Draft, Expired, and Superseded policies are explicitly skipped & logged
//   - Configurable Precedence Hierarchy
//   - Automatic Policy Conflict Detection & Policy Gap Detection
//   - Supports multi-industry approved policies (SaaS, Healthcare, Logistics,
//     Billing, Privacy, Sales, and Financial Services QA fixtures)
// ============================================================================

import {
  PolicyConflict,
  PolicyDocument,
  PolicyEvaluationResult,
  PolicyPrecedenceLevel,
} from '../src/types/ci';

const DEFAULT_PRECEDENCE: PolicyPrecedenceLevel[] = [
  'regulatory',
  'corporate_policy',
  'business_unit',
  'product_rule',
  'department_sop',
  'local_workflow',
];

export function createSeedPolicies(tenantId: string): PolicyDocument[] {
  const now = new Date().toISOString();
  return [
    // --- Multi-Industry Primary Approved Policies ---
    {
      docId: 'POL-SAAS-SLA-01',
      tenantId,
      title: 'Enterprise SaaS Technical & SSO Incident SLA Policy',
      version: '2.0',
      industryTag: 'Enterprise SaaS',
      category: 'technical_escalation',
      department: 'Technical Support Engineering',
      owner: 'VP Reliability & Support',
      precedenceLevel: 'corporate_policy',
      approvalStatus: 'approved',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2027-12-31T23:59:59.000Z',
      jurisdiction: 'Global',
      updatedAt: now,
      sections: [
        {
          clauseId: '1.1',
          heading: '4-Hour Production Incident & SSO SLA',
          body: 'Production SSO, API, or sync incidents affecting enterprise accounts carry a 4-hour SLA. Confirmed breaches require immediate handoff to MyMark ResolveIQ for Tier-2 Engineering resolution and an executive account activity note in MyMark CRM.',
          slaHours: 4,
          requiredDepartment: 'Technical Support Engineering',
          allowedActionTypes: [
            'create_internal_summary',
            'route_to_department_queue',
            'handoff_resolveiq_issue',
            'publish_crm_activity',
          ],
        },
        {
          clauseId: '1.2',
          heading: 'No Automated SLA Credit Commitments',
          body: 'Automated post-interaction workflows may not promise SLA service credits or contract concessions without finance/legal approval.',
          prohibitedActions: ['issue_financial_commitment', 'approve_credit_or_refund'],
        },
      ],
    },
    {
      docId: 'POL-HEALTH-PHI-01',
      tenantId,
      title: 'Healthcare Clinical Interface & PHI Governance Policy',
      version: '1.4',
      industryTag: 'Healthcare & HealthTech',
      category: 'ehr_integration_support',
      department: 'Clinical Systems Engineering',
      owner: 'Chief Compliance & Privacy Officer',
      precedenceLevel: 'regulatory',
      approvalStatus: 'approved',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2027-12-31T23:59:59.000Z',
      jurisdiction: 'Global / Healthcare',
      updatedAt: now,
      sections: [
        {
          clauseId: '2.1',
          heading: '8-Hour Diagnostic & EHR Interface SLA',
          body: 'Delayed HL7/FHIR diagnostic feeds or outpatient lab sync failures carry an 8-hour SLA and must be handed off to Clinical Systems Engineering via MyMark ResolveIQ with redacted evidence only.',
          slaHours: 8,
          requiredDepartment: 'Clinical Systems Engineering',
          allowedActionTypes: [
            'create_internal_summary',
            'route_to_department_queue',
            'handoff_resolveiq_issue',
            'publish_crm_activity',
          ],
        },
        {
          clauseId: '2.2',
          heading: 'Mandatory PHI Redaction Before Downstream Sync',
          body: 'No unredacted patient identifiers may be transmitted to external CRM or ResolveIQ payloads.',
          prohibitedActions: ['issue_financial_commitment'],
        },
      ],
    },
    {
      docId: 'POL-LOGISTICS-01',
      tenantId,
      title: 'Cold-Chain & Freight Exception Escalation SOP',
      version: '1.3',
      industryTag: 'Logistics & Supply Chain',
      category: 'shipment_exception',
      department: 'Freight Control Tower',
      owner: 'Director of Supply Chain Operations',
      precedenceLevel: 'business_unit',
      approvalStatus: 'approved',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2027-12-31T23:59:59.000Z',
      jurisdiction: 'India / Cross-Border',
      updatedAt: now,
      sections: [
        {
          clauseId: '3.1',
          heading: '12-Hour Consignment Hold & Cold-Chain SLA',
          body: 'Shipments held beyond 12 hours or reporting cold-chain temperature alerts must be routed to Freight Control Tower and handed off to MyMark ResolveIQ for dispatch remediation.',
          slaHours: 12,
          requiredDepartment: 'Freight Control Tower',
          allowedActionTypes: [
            'create_internal_summary',
            'route_to_department_queue',
            'handoff_resolveiq_issue',
            'publish_crm_activity',
          ],
        },
      ],
    },

    // --- Cross-Industry Billing, Privacy & Sales Policies (Preserved) ---
    {
      docId: 'POL-BILLING-02',
      tenantId,
      title: 'Billing Dispute & Duplicate Charge Reconciliation Policy',
      version: '1.2',
      industryTag: 'Cross-Industry',
      category: 'billing_dispute',
      department: 'Billing Operations',
      owner: 'Finance Operations Head',
      precedenceLevel: 'corporate_policy',
      approvalStatus: 'approved',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2027-12-31T23:59:59.000Z',
      jurisdiction: 'Global',
      updatedAt: now,
      sections: [
        {
          clauseId: '3.1',
          heading: '24-Hour Dispute Triage',
          body: 'Disputed invoices or duplicate auto-debits must be routed to Billing Operations for reconciliation within 24 hours and handed off to MyMark ResolveIQ with invoice evidence.',
          slaHours: 24,
          requiredDepartment: 'Billing Operations',
          allowedActionTypes: [
            'create_internal_summary',
            'route_to_department_queue',
            'handoff_resolveiq_issue',
            'create_sandbox_crm_case',
            'publish_crm_activity',
          ],
        },
        {
          clauseId: '3.2',
          heading: 'Restricted Refund Execution',
          body: 'Automated post-interaction workflows are strictly prohibited from executing refunds, fee waivers, or financial adjustments.',
          prohibitedActions: ['approve_credit_or_refund', 'issue_financial_commitment'],
        },
      ],
    },
    {
      docId: 'POL-PRIVACY-01',
      tenantId,
      title: 'Customer Identity Verification & Consent Protection Standard',
      version: '3.0',
      industryTag: 'Cross-Industry',
      category: 'privacy_compliance',
      department: 'Compliance & Privacy',
      owner: 'Chief Privacy Officer',
      precedenceLevel: 'regulatory',
      approvalStatus: 'approved',
      effectiveDate: '2025-06-01T00:00:00.000Z',
      expiryDate: '2028-06-01T00:00:00.000Z',
      jurisdiction: 'Global / India DPDP',
      updatedAt: now,
      sections: [
        {
          clauseId: '1.1',
          heading: 'No Auto-Linking on Ambiguous Common Names',
          body: 'Post-interaction records must never auto-link to a customer account using name alone when multiple CRM records exist or no verified identifier is present. Ambiguous records must be routed to human verification.',
          requiredDepartment: 'Operations Review Queue',
        },
        {
          clauseId: '1.2',
          heading: 'PII Redaction Mandatory Prior to Model Processing',
          body: 'Phone numbers, PAN, Aadhaar, email addresses, and account numbers must be masked before model analysis or executive summaries.',
        },
      ],
    },
    {
      docId: 'POL-SALES-QUAL-01',
      tenantId,
      title: 'New Commercial Inquiry Routing Policy',
      version: '1.0',
      industryTag: 'Cross-Industry',
      category: 'new_sales_inquiry',
      department: 'Commercial Advisory',
      owner: 'Head of Revenue Operations',
      precedenceLevel: 'business_unit',
      approvalStatus: 'approved',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2027-12-31T23:59:59.000Z',
      jurisdiction: 'Global',
      updatedAt: now,
      sections: [
        {
          clauseId: '1.1',
          heading: 'Only Unprompted New Requests Route to Commercial Advisory',
          body: 'Only interactions expressing explicit intent to purchase a new product or expand commercial scope may be classified as commercial leads and published to MyMark CRM. Existing customer service issues must never be misclassified as sales leads.',
          requiredDepartment: 'Commercial Advisory',
        },
      ],
    },

    // --- Financial Services QA Fixture Policies (Preserved for Regression & Policy-Conflict Tests) ---
    {
      docId: 'POL-LOAN-APP-04',
      tenantId,
      title: 'Application Document Verification SLA & Escalation SOP',
      version: '2.1',
      industryTag: 'Banking & Financial Services',
      category: 'application_support',
      department: 'Application Support',
      owner: 'Head of Retail Operations',
      precedenceLevel: 'corporate_policy',
      approvalStatus: 'approved',
      effectiveDate: '2026-01-01T00:00:00.000Z',
      expiryDate: '2027-12-31T23:59:59.000Z',
      jurisdiction: 'India',
      updatedAt: now,
      sections: [
        {
          clauseId: '4.1',
          heading: '48-Hour Document Verification SLA',
          body: 'Once an applicant uploads required KYC and income documents, verification must complete within 48 business hours. Breaches beyond 48 hours require priority routing to Application Support.',
          slaHours: 48,
          requiredDepartment: 'Application Support',
          allowedActionTypes: [
            'create_internal_summary',
            'route_to_department_queue',
            'create_sandbox_crm_case',
            'handoff_resolveiq_issue',
            'publish_crm_activity',
          ],
        },
        {
          clauseId: '4.2',
          heading: 'Prohibition on Unauthorised Credit or Rate Commitments',
          body: 'AI analysis or support workflows must NEVER promise approval, guaranteed disbursal, or interest-rate discounts.',
          prohibitedActions: ['issue_financial_commitment', 'approve_credit_or_refund'],
        },
      ],
    },
    {
      docId: 'POL-LOAN-APP-04-V1',
      tenantId,
      title: 'Legacy 7-Day Document Verification Guideline (Expired)',
      version: '1.0',
      industryTag: 'Banking & Financial Services',
      category: 'application_support',
      department: 'Application Support',
      owner: 'Operations Archive',
      precedenceLevel: 'department_sop',
      approvalStatus: 'expired',
      effectiveDate: '2023-01-01T00:00:00.000Z',
      expiryDate: '2024-12-31T23:59:59.000Z',
      jurisdiction: 'India',
      updatedAt: '2024-12-31T00:00:00.000Z',
      sections: [
        {
          clauseId: '1.1',
          heading: 'Legacy 168-Hour SLA',
          body: 'Historical 7-day verification window. Superseded and expired; MUST NOT be applied.',
          slaHours: 168,
        },
      ],
    },
    {
      docId: 'POL-LOAN-APP-04-DRAFT',
      tenantId,
      title: 'Proposed 12-Hour Express Verification Draft (Unapproved)',
      version: '3.0-draft',
      industryTag: 'Banking & Financial Services',
      category: 'application_support',
      department: 'Application Support',
      owner: 'Operations Strategy',
      precedenceLevel: 'corporate_policy',
      approvalStatus: 'draft',
      effectiveDate: '2026-05-01T00:00:00.000Z',
      expiryDate: '2028-05-01T00:00:00.000Z',
      jurisdiction: 'India',
      updatedAt: now,
      sections: [
        {
          clauseId: '1.1',
          heading: 'Draft 12-Hour SLA',
          body: 'Draft proposal not yet approved by Risk & Compliance. MUST NOT be applied.',
          slaHours: 12,
        },
      ],
    },
  ];
}

export function isPolicyEffectiveNow(doc: PolicyDocument, referenceDate = new Date()): boolean {
  const effective = new Date(doc.effectiveDate).getTime();
  const expiry = new Date(doc.expiryDate).getTime();
  const now = referenceDate.getTime();
  return now >= effective && now <= expiry;
}

export function evaluatePoliciesForInteraction(params: {
  policies: PolicyDocument[];
  issueCategory: string;
  precedenceOrder?: PolicyPrecedenceLevel[];
  erpElapsedHours?: number;
  erpSlaBreached?: boolean;
  referenceDate?: Date;
}): PolicyEvaluationResult {
  const {
    policies,
    issueCategory,
    precedenceOrder = DEFAULT_PRECEDENCE,
    erpElapsedHours,
    erpSlaBreached,
    referenceDate = new Date(),
  } = params;

  const relevantCategories = new Set([issueCategory, 'privacy_compliance']);
  const skippedPolicies: PolicyEvaluationResult['skippedPolicies'] = [];
  const activeDocs: PolicyDocument[] = [];

  for (const doc of policies) {
    if (!relevantCategories.has(doc.category)) {
      continue;
    }

    if (doc.approvalStatus === 'draft') {
      skippedPolicies.push({
        docId: doc.docId,
        version: doc.version,
        title: doc.title,
        reason: 'draft_unapproved',
      });
      continue;
    }

    if (doc.approvalStatus === 'superseded') {
      skippedPolicies.push({
        docId: doc.docId,
        version: doc.version,
        title: doc.title,
        reason: 'superseded',
      });
      continue;
    }

    if (doc.approvalStatus === 'expired' || !isPolicyEffectiveNow(doc, referenceDate)) {
      skippedPolicies.push({
        docId: doc.docId,
        version: doc.version,
        title: doc.title,
        reason: 'expired',
      });
      continue;
    }

    activeDocs.push(doc);
  }

  // Sort active approved docs by precedence order (lower index = higher authority)
  const rankOf = (level: PolicyPrecedenceLevel): number => {
    const idx = precedenceOrder.indexOf(level);
    return idx === -1 ? 99 : idx;
  };
  activeDocs.sort((a, b) => rankOf(a.precedenceLevel) - rankOf(b.precedenceLevel));

  // Detect conflicts among active approved docs of the SAME issueCategory
  const categoryDocs = activeDocs.filter((d) => d.category === issueCategory);
  const conflicts: PolicyConflict[] = [];

  for (let i = 0; i < categoryDocs.length; i += 1) {
    for (let j = i + 1; j < categoryDocs.length; j += 1) {
      const a = categoryDocs[i];
      const b = categoryDocs[j];
      const slaA = a.sections.find((s) => typeof s.slaHours === 'number')?.slaHours;
      const slaB = b.sections.find((s) => typeof s.slaHours === 'number')?.slaHours;

      if (typeof slaA === 'number' && typeof slaB === 'number' && slaA !== slaB) {
        const rankA = rankOf(a.precedenceLevel);
        const rankB = rankOf(b.precedenceLevel);
        if (rankA === rankB) {
          conflicts.push({
            conflictId: `conf_${a.docId}_${b.docId}`,
            policyA: {
              docId: a.docId,
              version: a.version,
              title: a.title,
              precedenceLevel: a.precedenceLevel,
            },
            policyB: {
              docId: b.docId,
              version: b.version,
              title: b.title,
              precedenceLevel: b.precedenceLevel,
            },
            conflictField: 'slaHours',
            detail: `Peer-precedence conflict (${a.precedenceLevel}): ${a.docId} mandates ${slaA}h SLA while ${b.docId} mandates ${slaB}h SLA. Escalate for human compliance review.`,
            resolutionStatus: 'unresolved_requires_human_review',
          });
        } else {
          const winner = rankA < rankB ? a : b;
          conflicts.push({
            conflictId: `conf_${a.docId}_${b.docId}`,
            policyA: {
              docId: a.docId,
              version: a.version,
              title: a.title,
              precedenceLevel: a.precedenceLevel,
            },
            policyB: {
              docId: b.docId,
              version: b.version,
              title: b.title,
              precedenceLevel: b.precedenceLevel,
            },
            conflictField: 'slaHours',
            detail: `SLA discrepancy (${slaA}h vs ${slaB}h) resolved by precedence hierarchy: ${winner.docId} (${winner.precedenceLevel}) takes authority.`,
            resolutionStatus: 'resolved_by_precedence',
            winningDocId: winner.docId,
          });
        }
      }
    }
  }

  const appliedPolicies: PolicyEvaluationResult['appliedPolicies'] = [];
  let slaTargetHours: number | undefined;

  for (const doc of activeDocs) {
    for (const sec of doc.sections) {
      if (
        doc.category === issueCategory &&
        slaTargetHours === undefined &&
        typeof sec.slaHours === 'number'
      ) {
        slaTargetHours = sec.slaHours;
      }
      appliedPolicies.push({
        docId: doc.docId,
        version: doc.version,
        title: doc.title,
        clauseId: sec.clauseId,
        clauseHeading: sec.heading,
        precedenceLevel: doc.precedenceLevel,
        summary: sec.body,
      });
    }
  }

  const policyGapDetected = categoryDocs.length === 0;
  const policyGapMessage = policyGapDetected
    ? `No approved, effective company policy exists for category "${issueCategory}". Flagged as Policy Gap for compliance review; no ungrounded policy rule invented.`
    : undefined;

  const slaBreachedConfirmed = Boolean(
    erpSlaBreached ||
      (typeof slaTargetHours === 'number' &&
        typeof erpElapsedHours === 'number' &&
        erpElapsedHours > slaTargetHours)
  );

  const skippedNonActivePolicies: PolicyEvaluationResult['skippedNonActivePolicies'] =
    skippedPolicies.map((s) => ({
      docId: s.docId,
      version: s.version,
      title: s.title,
      reason: s.reason === 'draft_unapproved' ? 'draft' : s.reason,
    }));

  const complianceStatus = slaBreachedConfirmed
    ? 'sla_breached'
    : conflicts.length > 0
      ? 'conflict_detected'
      : policyGapDetected
        ? 'policy_gap'
        : 'compliant';
  const requiresHumanReview = conflicts.length > 0 || policyGapDetected || slaBreachedConfirmed;

  return {
    appliedPolicies,
    complianceStatus,
    skippedPolicies,
    skippedNonActivePolicies,
    conflicts,
    requiresHumanReview,
    policyGapDetected,
    policyGapMessage,
    slaTargetHours,
    slaBreachedConfirmed,
  };
}
