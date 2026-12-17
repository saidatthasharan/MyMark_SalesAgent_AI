import { beforeEach, describe, expect, it } from 'vitest';
import { SANDBOX_TENANT_ID } from '../server/auth';
import { handleCiRequest } from '../server/ciHandlers';
import { ciStore } from '../server/ciStore';
import { validateEvidenceReferences } from '../server/intelligenceEngine';
import { getWebhookSigningSecret, signWebhookPayload } from '../server/security';
import {
  CompletedInteraction,
  ExternalHandoffRecord,
  InteractionAnalysis,
  ProposedAction,
} from '../src/types/ci';

const ADMIN_HEADERS = {
  'x-mymark-sandbox-preview': 'true',
  'x-ci-role': 'tenant_admin',
  'x-mymark-tenant-id': SANDBOX_TENANT_ID,
};

const ANALYST_HEADERS = {
  'x-mymark-sandbox-preview': 'true',
  'x-ci-role': 'analyst',
  'x-mymark-tenant-id': SANDBOX_TENANT_ID,
};

const OTHER_TENANT_HEADERS = {
  'x-mymark-sandbox-preview': 'true',
  'x-ci-role': 'tenant_admin',
  'x-mymark-tenant-id': 'tenant_other_isolated',
};

function payloadObj(val: unknown): Record<string, unknown> {
  return (val ?? {}) as Record<string, unknown>;
}

describe('MyMark Conversation Intelligence — MVP Evolution Acceptance & Regression Suite', () => {
  beforeEach(() => {
    process.env.CI_DISABLE_LLM = 'true';
    ciStore.resetAll();
  });

  it('loads and analyses the eight-record showcase pack in the sandbox tenant idempotently', async () => {
    const first = await handleCiRequest({
      method: 'POST',
      subPath: '/demo/showcase-pack',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: {},
    });
    expect(first.status).toBe(200);
    const firstBody = payloadObj(first.payload) as {
      count: number;
      results: { wasDuplicate: boolean; interaction: CompletedInteraction; analysis: InteractionAnalysis; actions: ProposedAction[] }[];
    };
    expect(firstBody.count).toBe(8);
    expect(firstBody.results).toHaveLength(8);
    expect(firstBody.results.every((result) => result.analysis && result.actions)).toBe(true);
    expect(firstBody.results.some((result) => result.analysis.identifiedRisks?.some((risk) => risk.riskType === 'sla_breach'))).toBe(true);
    expect(firstBody.results.some((result) => result.interaction.correlation.status === 'ambiguous_multiple_matches')).toBe(true);

    const second = await handleCiRequest({
      method: 'POST',
      subPath: '/demo/showcase-pack',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: {},
    });
    expect(second.status).toBe(200);
    const secondBody = payloadObj(second.payload) as { count: number; results: { wasDuplicate: boolean }[] };
    expect(secondBody.count).toBe(8);
    expect(secondBody.results.every((result) => result.wasDuplicate)).toBe(true);
  });

  it('executes full 13-step acceptance flow (Enterprise SaaS -> Evidence -> CRM Activity -> ResolveIQ Handoff -> Audit)', async () => {
    // 1-2. Ingest realistic completed meeting transcript with source & verified customer IDs
    const ingestRes = await handleCiRequest({
      method: 'POST',
      subPath: '/interactions/ingest',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: {
        externalInteractionId: 'SAAS-MEET-2026-001',
        sourceProvider: 'CloudMeet AI Recorder',
        sourceType: 'meeting_recorder',
        channel: 'meeting_transcript',
        businessDomain: 'Enterprise SaaS',
        identityClaims: {
          claimedName: 'Priya Nair',
          customerId: 'CUST-SAAS-7710',
          applicationId: 'SUB-SAAS-2026-7710',
        },
        rawTranscript: [
          'Customer: Our production SSO login on SUB-SAAS-2026-7710 has been down for 11 hours. This outage is blocking 240 engineers and is unacceptable — we need an urgent fix by today EOD, otherwise we may reconsider renewal.',
          'Agent: Acknowledged Priya. I am escalating SUB-SAAS-2026-7710 to Tier-2 Support Engineering and will follow up within 2 hours.',
        ].join('\n'),
        autoAnalyse: false,
      },
    });
    expect(ingestRes.status).toBe(201);
    const interaction = payloadObj(ingestRes.payload).interaction as CompletedInteraction;

    // 3. Verified customer correlation
    expect(interaction.correlation.status).toBe('matched_verified_id');
    expect(interaction.correlation.matchedCustomerId).toBe('CUST-SAAS-7710');
    expect(interaction.correlation.erpRecords.some((r) => r.recordId === 'SUB-SAAS-2026-7710')).toBe(
      true
    );

    // 4-8. Run post-interaction intelligence analysis
    const analyseRes = await handleCiRequest({
      method: 'POST',
      subPath: `/interactions/${interaction.interactionId}/analyse`,
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: {},
    });
    expect(analyseRes.status).toBe(200);
    const analyseBody = payloadObj(analyseRes.payload);
    const analysis = analyseBody.analysis as InteractionAnalysis;
    const actions = analyseBody.actions as ProposedAction[];

    // 5-6. Verify 15-dimension evidence-backed findings, commitments, pain points & verified citations
    expect(analysis.issueCategory).toBe('technical_escalation');
    expect(analysis.sentiment.label).toBe('negative');
    expect(analysis.urgency).toBe('urgent');
    expect(analysis.painPoints.length).toBeGreaterThan(0);
    expect(analysis.explicitRequirements.length).toBeGreaterThan(0);
    expect(analysis.commitments.some((c) => c.status === 'breached_verified')).toBe(true);
    expect(analysis.commitments.some((c) => c.requestedDeadline)).toBe(true);
    expect(analysis.commitments.some((c) => c.commitmentType === 'customer_requested_deadline' && c.obligatedParty === 'company' && c.promisedBy === 'company')).toBe(true);
    expect(analysis.identifiedRisks?.some((risk) => risk.riskType === 'sla_breach' && risk.severity === 'critical' && risk.evidenceIds.length > 0)).toBe(true);
    expect(analysis.identifiedRisks?.some((risk) => risk.riskType === 'renewal_churn_risk' && risk.severity === 'high' && risk.evidenceIds.length > 0)).toBe(true);
    expect(analysis.evidenceVerificationPassed).toBe(true);
    expect(analysis.evidenceReferences.some((e) => e.classification === 'customer_stated')).toBe(true);
    expect(analysis.evidenceReferences.some((e) => e.classification === 'agent_stated')).toBe(true);
    expect(
      analysis.evidenceReferences.some((e) => e.classification === 'verified_external_system')
    ).toBe(true);

    // 7. Policy observations
    expect(analysis.policyEvaluation.appliedPolicies.some((p) => p.docId === 'POL-SAAS-SLA-01')).toBe(
      true
    );
    expect(analysis.policyEvaluation.slaBreachedConfirmed).toBe(true);

    // 8. Recommended CRM activity publication + ResolveIQ issue handoff
    const crmAct = actions.find((a) => a.actionType === 'publish_crm_activity');
    const riqAct = actions.find((a) => a.actionType === 'handoff_resolveiq_issue');
    expect(crmAct).toBeDefined();
    expect(riqAct).toBeDefined();
    expect(crmAct!.handoffCategory).toBe('crm_activity_publication');
    expect(riqAct!.handoffCategory).toBe('resolveiq_issue_handoff');
    expect(riqAct!.evidenceIds.length).toBeGreaterThan(0);
    expect(crmAct!.evidenceIds.length).toBeGreaterThan(0);
    expect(crmAct!.evidenceIds).not.toEqual(riqAct!.evidenceIds);

    // 9. Enforce approval workflow: analyst role MUST be denied (403)
    const deniedRes = await handleCiRequest({
      method: 'POST',
      subPath: `/actions/${crmAct!.actionId}/approve`,
      headers: ANALYST_HEADERS,
      rawBody: '{}',
      query: {},
      body: { executeImmediately: true },
    });
    expect(deniedRes.status).toBe(403);

    // 10. Approved sandbox CRM activity publication (SBX-CRM-ACT-*)
    const crmApprove = await handleCiRequest({
      method: 'POST',
      subPath: `/actions/${crmAct!.actionId}/approve`,
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: { executeImmediately: true },
    });
    expect(crmApprove.status).toBe(200);
    const executedCrm = payloadObj(crmApprove.payload).action as ProposedAction;
    expect(executedCrm.externalReferenceId).toMatch(/^SBX-CRM-ACT-/);
    expect(executedCrm.handoffStatus).toBe('sandbox_delivered');
    expect(executedCrm.isSandboxTarget).toBe(true);

    // 11. Approved sandbox ResolveIQ issue handoff (SBX-RIQ-*)
    const riqApprove = await handleCiRequest({
      method: 'POST',
      subPath: `/actions/${riqAct!.actionId}/approve`,
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: { executeImmediately: true },
    });
    expect(riqApprove.status).toBe(200);
    const riqBody = payloadObj(riqApprove.payload);
    const executedRiq = riqBody.action as ProposedAction;
    const riqHandoff = riqBody.handoffRecord as ExternalHandoffRecord;
    expect(executedRiq.externalReferenceId).toMatch(/^SBX-RIQ-/);
    expect(executedRiq.handoffStatus).toBe('sandbox_delivered');
    expect(riqHandoff.destinationSystem).toBe('MyMark ResolveIQ (Sandbox)');
    expect(riqHandoff.slaTargetHours).toBe(4);

    // 12-13. Verify handoff references, status, and complete audit trail in workspace snapshot
    const ws = await handleCiRequest({
      method: 'GET',
      subPath: '/workspace',
      headers: ADMIN_HEADERS,
      rawBody: '',
      query: {},
      body: {},
    });
    expect(ws.status).toBe(200);
    const wsBody = payloadObj(ws.payload);
    const handoffs = wsBody.handoffs as ExternalHandoffRecord[];
    expect(handoffs.length).toBe(2);
    const auditActions = (wsBody.auditLogs as { action: string }[]).map((a) => a.action);
    expect(auditActions).toContain('interaction.ingested');
    expect(auditActions).toContain('interaction.analysed');
    expect(auditActions).toContain('handoff.crm_activity_delivered');
    expect(auditActions).toContain('handoff.resolveiq_issue_delivered');
  });

  it('supports switching industry configurations across Healthcare and Logistics without hardcoded loan assumptions', async () => {
    const hlthCfg = await handleCiRequest({
      method: 'POST',
      subPath: '/tenant/config',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: { industryPresetId: 'healthcare', industryDomain: 'Healthcare & HealthTech' },
    });
    expect(hlthCfg.status).toBe(200);

    const hlthDemo = await handleCiRequest({
      method: 'POST',
      subPath: '/demo/multi-industry-scenario',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: { scenario: 'healthcare' },
    });
    expect(hlthDemo.status).toBe(201);
    const hlthAnalysis = payloadObj(hlthDemo.payload).analysis as InteractionAnalysis;
    expect(hlthAnalysis.issueCategory).toBe('ehr_integration_support');
    expect(hlthAnalysis.routingDecision.departmentId).toBe('dept_clinical_systems');
    expect(
      hlthAnalysis.policyEvaluation.appliedPolicies.some((p) => p.docId === 'POL-HEALTH-PHI-01')
    ).toBe(true);

    const logCfg = await handleCiRequest({
      method: 'POST',
      subPath: '/tenant/config',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: { industryPresetId: 'logistics', industryDomain: 'Logistics & Supply Chain' },
    });
    expect(logCfg.status).toBe(200);

    const logDemo = await handleCiRequest({
      method: 'POST',
      subPath: '/demo/multi-industry-scenario',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: { scenario: 'logistics' },
    });
    expect(logDemo.status).toBe(201);
    const logAnalysis = payloadObj(logDemo.payload).analysis as InteractionAnalysis;
    expect(logAnalysis.issueCategory).toBe('shipment_exception');
    expect(logAnalysis.routingDecision.departmentId).toBe('dept_control_tower');
    expect(
      logAnalysis.policyEvaluation.appliedPolicies.some((p) => p.docId === 'POL-LOGISTICS-01')
    ).toBe(true);
  });

  it('handles unknown categories safely (general_review + humanReviewRequired) and blocks ambiguous name-only matching', async () => {
    const unk = await handleCiRequest({
      method: 'POST',
      subPath: '/demo/multi-industry-scenario',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: { scenario: 'ambiguous_category' },
    });
    expect(unk.status).toBe(201);
    const unkAnalysis = payloadObj(unk.payload).analysis as InteractionAnalysis;
    expect(unkAnalysis.issueCategory).toBe('general_review');
    expect(unkAnalysis.isAmbiguousCategory).toBe(true);
    expect(unkAnalysis.humanReviewRequired).toBe(true);
    expect(unkAnalysis.routingDecision.departmentId).toBe('dept_general_review');

    const ambig = await handleCiRequest({
      method: 'POST',
      subPath: '/interactions/ingest',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: {
        externalInteractionId: 'AMBIG-CALL-001',
        sourceProvider: 'Human Contact Centre',
        channel: 'human_voice_call',
        identityClaims: { claimedName: 'Ramesh Kumar' },
        rawTranscript: 'Customer: Hello, this is Ramesh Kumar checking on my request.',
        autoAnalyse: true,
      },
    });
    expect(ambig.status).toBe(201);
    const ambigBody = payloadObj(ambig.payload);
    const ambigInt = ambigBody.interaction as CompletedInteraction;
    const ambigAnl = ambigBody.analysis as InteractionAnalysis;
    expect(ambigInt.correlation.status).toBe('ambiguous_multiple_matches');
    expect(ambigInt.correlation.matchedCustomerId).toBeUndefined();
    expect(ambigAnl.routingDecision.departmentId).toBe('dept_human_triage');
  });

  it('enforces evidence citation verification gate, duplicate webhook handling, strict tenant isolation, and human QA review separation', async () => {
    const check = validateEvidenceReferences(
      [
        {
          factId: 'f1',
          label: 'Grounded',
          value: 'Valid',
          classification: 'customer_stated',
          evidenceId: 'EV-SEG_001',
          confidence: 0.9,
        },
        {
          factId: 'f2',
          label: 'Fabricated',
          value: 'Ungrounded claim',
          classification: 'ai_inferred',
          evidenceId: 'EV-FABRICATED-999',
          confidence: 0.9,
        },
      ],
      [
        {
          evidenceId: 'EV-SEG_001',
          sourceType: 'transcript_segment',
          sourceId: 'seg_001',
          quote: 'Customer statement',
          classification: 'customer_stated',
          verified: true,
        },
      ]
    );
    expect(check.passed).toBe(false);
    expect(check.strippedCount).toBe(1);
    expect(check.verifiedFacts[1].evidenceId).toBeUndefined();
    expect(check.verifiedFacts[1].classification).toBe('human_review_required');

    const webhookBodyObj = {
      externalInteractionId: 'WH-DUP-900',
      sourceProvider: 'External Voice Gateway',
      channel: 'ai_voice_call',
      identityClaims: { customerId: 'CUST-SAAS-7710' },
      rawTranscript: 'Customer: Checking SSO outage status on SUB-SAAS-2026-7710.',
    };
    const rawBody = JSON.stringify(webhookBodyObj);
    const secret = getWebhookSigningSecret();
    const ts1 = String(Math.floor(Date.now() / 1000));
    const sig1 = signWebhookPayload(rawBody, ts1, secret);

    const firstWh = await handleCiRequest({
      method: 'POST',
      subPath: '/webhooks/interaction',
      headers: {
        'x-mymark-signature': sig1,
        'x-mymark-timestamp': ts1,
        'x-mymark-tenant-id': SANDBOX_TENANT_ID,
      },
      rawBody,
      query: {},
      body: webhookBodyObj,
    });
    expect(firstWh.status).toBe(201);

    const ts2 = String(Number(ts1) + 1);
    const sig2 = signWebhookPayload(rawBody, ts2, secret);
    const secondWh = await handleCiRequest({
      method: 'POST',
      subPath: '/webhooks/interaction',
      headers: {
        'x-mymark-signature': sig2,
        'x-mymark-timestamp': ts2,
        'x-mymark-tenant-id': SANDBOX_TENANT_ID,
      },
      rawBody,
      query: {},
      body: webhookBodyObj,
    });
    expect(secondWh.status).toBe(200);
    expect(payloadObj(secondWh.payload).duplicate).toBe(true);

    const crossTenantBlocked = await handleCiRequest({
      method: 'GET',
      subPath: '/workspace',
      headers: OTHER_TENANT_HEADERS,
      rawBody: '',
      query: {},
      body: {},
    });
    expect(crossTenantBlocked.status).toBe(403);

    const isolatedSnap = ciStore.getWorkspaceSnapshot({
      uid: 'isolated_admin',
      email: 'admin@other-enterprise.test',
      displayName: 'Other Tenant Admin',
      role: 'tenant_admin',
      tenantId: 'tenant_other_isolated',
      authMode: 'firebase_jwt',
    });
    expect(isolatedSnap.interactions.length).toBe(0);

    const evalRes = await handleCiRequest({
      method: 'POST',
      subPath: '/evaluate',
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: { benchmarkId: 'bench_billing_restricted' },
    });
    expect(evalRes.status).toBe(200);
    const run = payloadObj(evalRes.payload).run as {
      runId: string;
      passed: boolean;
      humanReviewStatus: string;
    };
    expect(run.passed).toBe(true);
    expect(run.humanReviewStatus).toBe('pending_human_review');

    const signOff = await handleCiRequest({
      method: 'POST',
      subPath: `/evaluate/${run.runId}/human-review`,
      headers: ADMIN_HEADERS,
      rawBody: '{}',
      query: {},
      body: { status: 'human_verified', notes: 'Reviewed and confirmed restricted block.' },
    });
    expect(signOff.status).toBe(200);
    expect((payloadObj(signOff.payload).run as { humanReviewStatus: string }).humanReviewStatus).toBe(
      'human_verified'
    );
  });
});
