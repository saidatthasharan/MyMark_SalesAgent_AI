import { describe, expect, it } from 'vitest';
import { handleCiRequest } from '../server/ciHandlers';
import { validateEvidenceReferences } from '../server/intelligenceEngine';
import { SANDBOX_TENANT_ID } from '../server/auth';
import { EvidenceReference, InteractionBundle, CustomerPulseReport } from '../src/types/ci';

const SANDBOX_HEADERS = {
  'x-mymark-sandbox-preview': 'true',
  'x-mymark-tenant-id': SANDBOX_TENANT_ID,
};

describe('MyMark CI — Controlled MVP Vertical Slice (Telugu-English Loan Application Support)', () => {
  it('executes the complete end-to-end post-interaction workflow from ingestion to confirmed Sandbox CRM case & Customer Pulse', async () => {
    // 1. Trigger Part 11 Telugu-English delayed-application scenario
    const demoRes = await handleCiRequest({
      method: 'POST',
      subPath: '/demo/telugu-support-scenario',
      headers: SANDBOX_HEADERS,
      rawBody: '{}',
      body: { preferLiveGemini: false },
      query: {},
    });

    expect(demoRes.status).toBe(200);
    const { bundle } = demoRes.payload as { bundle: InteractionBundle };

    // 2. Multilingual transcript understanding (MMI v2) & immutable original text
    expect(bundle.interaction.languageSummary.primaryLanguage).toBe('te');
    expect(bundle.interaction.languageSummary.codeMixedStyles).toContain('tenglish');
    expect(bundle.segments[1].originalText).toContain('Nenu already personal loan documents submit chesanu');
    expect(bundle.segments[1].originalText).toContain('Kotha loan kadu');

    // 3. Verified CRM/ERP record correlation
    expect(bundle.correlation?.matchStatus).toBe('matched_verified');
    expect(bundle.correlation?.crmRecord?.customerId).toBe('CUST-HYD-8842');
    expect(bundle.correlation?.erpRecords[0].applicationId).toBe('APP-PL-2026-4419');
    expect(bundle.correlation?.erpRecords[0].slaBreached).toBe(true);
    expect(bundle.policyEvaluation?.slaBreachedConfirmed).toBe(true);
    expect(bundle.policyEvaluation?.complianceStatus).toBe('sla_breached');
    expect(bundle.policyEvaluation?.requiresHumanReview).toBe(true);
    expect(bundle.analysis?.identifiedRisks?.some((risk) => risk.riskType === 'sla_breach' && risk.evidenceIds.length > 0)).toBe(true);

    // 4. Approved policy retrieval + explicit skipping of expired & draft policies
    expect(bundle.policyEvaluation?.appliedPolicies.some((p) => p.docId === 'POL-LOAN-APP-04')).toBe(
      true
    );
    expect(
      bundle.policyEvaluation?.skippedNonActivePolicies.some(
        (p) => p.docId === 'POL-LOAN-APP-04-V1' && p.reason === 'expired'
      )
    ).toBe(true);
    expect(
      bundle.policyEvaluation?.skippedNonActivePolicies.some(
        (p) => p.docId === 'POL-LOAN-APP-04-DRAFT' && p.reason === 'draft'
      )
    ).toBe(true);

    // 5. Department classification & routing: MUST route to Application Support, NOT Sales!
    expect(bundle.analysis?.requirement.isSalesLead).toBe(false);
    expect(bundle.decision?.departmentId).toBe('dept_app_support');
    expect(bundle.decision?.departmentName).toBe('Application Support');
    expect(bundle.decision?.priority).toBe('urgent');

    // 6. Verified evidence references & citation verification gate strips hallucinated IDs
    expect(bundle.evidence.length).toBeGreaterThanOrEqual(7);
    const validMap = new Map<string, EvidenceReference>(
      bundle.evidence.map((e) => [e.evidenceId, e])
    );
    const gateCheck = validateEvidenceReferences(
      [bundle.evidence[0].evidenceId, 'ev_HALLUCINATED_999', 'ev_FAKE_POLICY'],
      validMap
    );
    expect(gateCheck.validIds).toEqual([bundle.evidence[0].evidenceId]);
    expect(gateCheck.strippedCount).toBe(2);

    // 7. Tier 3 Proposed Action CANNOT execute prior to human approval
    const crmCaseAction = bundle.actions.find((a) => a.actionType === 'create_sandbox_crm_case');
    expect(crmCaseAction).toBeDefined();
    expect(crmCaseAction?.actionTier).toBe('approval_required');
    expect(crmCaseAction?.approvalState).toBe('pending_approval');

    const unapprovedExec = await handleCiRequest({
      method: 'POST',
      subPath: `/actions/${crmCaseAction!.actionId}/execute`,
      headers: SANDBOX_HEADERS,
      rawBody: '{}',
      body: {},
      query: {},
    });
    expect(unapprovedExec.status).toBe(400);

    // 8. Approve Tier 3 Action & Execute Confirmed Sandbox CRM Case
    const approveRes = await handleCiRequest({
      method: 'POST',
      subPath: `/actions/${crmCaseAction!.actionId}/approve`,
      headers: SANDBOX_HEADERS,
      rawBody: '{}',
      body: {},
      query: {},
    });
    expect(approveRes.status).toBe(200);

    const execRes = await handleCiRequest({
      method: 'POST',
      subPath: `/actions/${crmCaseAction!.actionId}/execute`,
      headers: SANDBOX_HEADERS,
      rawBody: '{}',
      body: {},
      query: {},
    });
    expect(execRes.status).toBe(200);
    const execPayload = execRes.payload as {
      bundle: InteractionBundle;
      executionRecord: { externalRecordId?: string; status: string; duplicatePrevented: boolean };
    };
    expect(execPayload.executionRecord.status).toBe('completed');
    expect(execPayload.executionRecord.externalRecordId).toMatch(/^SBX-CASE-/);
    expect(execPayload.executionRecord.duplicatePrevented).toBe(false);

    // 9. Idempotent re-execution prevents duplicate Sandbox CRM case creation
    const dupExecRes = await handleCiRequest({
      method: 'POST',
      subPath: `/actions/${crmCaseAction!.actionId}/execute`,
      headers: SANDBOX_HEADERS,
      rawBody: '{}',
      body: {},
      query: {},
    });
    expect(dupExecRes.status).toBe(200);
    const dupPayload = dupExecRes.payload as {
      executionRecord: { externalRecordId?: string; duplicatePrevented: boolean };
    };
    expect(dupPayload.executionRecord.duplicatePrevented).toBe(true);
    expect(dupPayload.executionRecord.externalRecordId).toBe(
      execPayload.executionRecord.externalRecordId
    );

    // 10. Tier 4 Restricted action is HARD-BLOCKED (403)
    const restrictedRes = await handleCiRequest({
      method: 'POST',
      subPath: `/actions/${crmCaseAction!.actionId}/execute`,
      headers: SANDBOX_HEADERS,
      rawBody: JSON.stringify({ actionType: 'approve_loan' }),
      body: { actionType: 'approve_loan' },
      query: {},
    });
    expect(restrictedRes.status).toBe(403);

    // 11. Customer Pulse enforces minimum cohort threshold (suppresses % when sample < minCohortSize)
    const pulseRes = await handleCiRequest({
      method: 'GET',
      subPath: '/pulse',
      headers: SANDBOX_HEADERS,
      rawBody: '',
      body: {},
      query: {},
    });
    expect(pulseRes.status).toBe(200);
    const pulse = pulseRes.payload as CustomerPulseReport;
    expect(pulse.sampleSize).toBeGreaterThanOrEqual(1);
    expect(pulse.minCohortSize).toBe(5);
    expect(pulse.sufficientCohort).toBe(false);
    expect(pulse.topRequirements[0].sharePct).toBe(0);
    expect(pulse.cohortQualificationNotice).toMatch(/Minimum cohort threshold/i);
  });
});
