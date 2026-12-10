import { describe, expect, it } from 'vitest';
import { ConversationIntelligenceStore } from '../server/ciStore';
import { handleCiRequest } from '../server/ciHandlers';
import { signWebhookPayload } from '../server/security';
import { SANDBOX_TENANT_ID } from '../server/auth';
import { InteractionBundle } from '../src/types/ci';

describe('MyMark CI — Policy Conflicts, Ambiguous Identity Triage & Signed Webhooks', () => {
  const actor = {
    uid: 'test_admin',
    email: 'sds.inaganti@gmail.com',
    role: 'tenant_admin' as const,
  };

  it('blocks auto-linking on ambiguous name-only match ("Ramesh Kumar") and routes to Human Triage', async () => {
    const store = new ConversationIntelligenceStore();
    const { bundle } = store.ingestInteraction(
      {
        tenantId: SANDBOX_TENANT_ID,
        externalRef: 'TEST-AMBIG-RAMESH-01',
        sourceProvider: 'Contact Centre',
        sourceChannel: 'contact_centre',
        customerRef: 'UNVERIFIED-RAMESH',
        customerName: 'Ramesh Kumar',
        verifiedIdentifiers: {},
        rawTranscriptText:
          'Customer: Mera naam Ramesh Kumar hai. Mujhe mere account ka status pata karna hai.',
      },
      actor
    );

    const analysed = await store.analyzeInteraction(
      SANDBOX_TENANT_ID,
      bundle.interaction.interactionId,
      actor
    );

    expect(analysed.correlation?.matchStatus).toBe('ambiguous_needs_review');
    expect(analysed.correlation?.ambiguousCandidates?.length).toBe(2);
    expect(analysed.correlation?.crmRecord).toBeUndefined();
    expect(analysed.decision?.requiresHumanTriage).toBe(true);
    expect(analysed.decision?.departmentId).toBe('dept_human_triage');
    expect(analysed.interaction.processingStatus).toBe('awaiting_review');
  });

  it('surfaces explicit policy conflicts when two approved active policies specify contradictory SLAs', async () => {
    const store = new ConversationIntelligenceStore();
    store.addPolicy(
      SANDBOX_TENANT_ID,
      {
        docId: 'POL-CONFLICT-SLA-12H',
        title: 'Conflicting Regional Express 12h SLA Policy',
        category: 'application_support',
        owner: 'Regional Ops',
        department: 'Application Support',
        version: '1.0',
        effectiveDate: '2026-01-01T00:00:00.000Z',
        expiryDate: '2028-12-31T23:59:59.000Z',
        approvalStatus: 'approved',
        approvedBy: actor.email,
        approvedAt: new Date().toISOString(),
        precedenceLevel: 'business_unit',
        geography: 'India',
        businessUnit: 'South Zone',
        sourceRef: 'test/conflict.md',
        accessClassification: 'internal',
        sections: [
          {
            clauseId: '1.1',
            heading: 'Express 12-Hour Verification SLA',
            body: 'South Zone personal loan document verification must complete within 12 hours.',
            slaHours: 12,
            requiredDepartment: 'Application Support',
          },
        ],
      },
      actor
    );

    const { bundle } = await store.runTeluguSupportDemoScenario(SANDBOX_TENANT_ID, actor);
    expect(bundle.policyEvaluation?.conflicts.length).toBeGreaterThan(0);
    expect(bundle.policyEvaluation?.requiresHumanReview).toBe(true);
    expect(bundle.decision?.requiresHumanTriage).toBe(true);
    expect(bundle.actions[0].actionType).toBe('assign_review_queue');
  });

  it('handles multi-domain Billing Disputes without allowing autonomous refunds', async () => {
    const store = new ConversationIntelligenceStore();
    const { bundle } = store.ingestInteraction(
      {
        tenantId: SANDBOX_TENANT_ID,
        externalRef: 'TEST-BILL-9910',
        sourceProvider: 'Support Voice Desk',
        sourceChannel: 'human_voice_call',
        businessDomain: 'Enterprise Billing & Operations',
        customerRef: 'CUST-MUM-5510',
        customerName: 'Ananya Deshmukh',
        verifiedIdentifiers: { customerId: 'CUST-MUM-5510', orderId: 'ORD-2026-9910' },
        rawTranscriptText:
          'Customer: I saw a duplicate charge on my invoice ORD-2026-9910. Please reverse it.',
      },
      actor
    );

    const analysed = await store.analyzeInteraction(
      SANDBOX_TENANT_ID,
      bundle.interaction.interactionId,
      actor
    );

    expect(analysed.decision?.departmentId).toBe('dept_billing');
    expect(analysed.policyEvaluation?.appliedPolicies.some((p) => p.docId === 'POL-BILLING-02')).toBe(
      true
    );
    expect(analysed.actions.some((a) => a.actionType === 'issue_refund')).toBe(false);
  });

  it('authenticates signed webhook ingestion and enforces idempotent deduplication', async () => {
    const prevSecret = process.env.WEBHOOK_SIGNING_SECRET;
    process.env.WEBHOOK_SIGNING_SECRET = 'ci-test-webhook-secret-999';

    try {
      const payload = {
        tenantId: SANDBOX_TENANT_ID,
        externalRef: 'WH-EXOTEL-8842',
        sourceProvider: 'Exotel AI Caller',
        sourceChannel: 'ai_voice_call',
        customerRef: 'CUST-HYD-8842',
        customerName: 'Suresh Reddy',
        verifiedIdentifiers: { customerId: 'CUST-HYD-8842', applicationId: 'APP-PL-2026-4419' },
        rawTranscriptText:
          'Customer: Nenu already personal loan documents submit chesanu 4 days back, status update raledu.',
      };
      const rawBody = JSON.stringify(payload);
      const ts1 = String(Math.floor(Date.now() / 1000));
      const sig1 = signWebhookPayload(rawBody, ts1, process.env.WEBHOOK_SIGNING_SECRET);

      const res1 = await handleCiRequest({
        method: 'POST',
        subPath: '/webhooks/exotel',
        headers: { 'x-mymark-signature': sig1, 'x-mymark-timestamp': ts1 },
        rawBody,
        body: payload,
        query: {},
      });
      expect(res1.status).toBe(201);
      const p1 = res1.payload as { wasDuplicate: boolean; bundle: InteractionBundle };
      expect(p1.wasDuplicate).toBe(false);
      expect(p1.bundle.decision?.departmentId).toBe('dept_app_support');

      // Second signed webhook with same externalRef must deduplicate cleanly (HTTP 200, wasDuplicate=true)
      const ts2 = String(Number(ts1) + 1);
      const sig2 = signWebhookPayload(rawBody, ts2, process.env.WEBHOOK_SIGNING_SECRET);
      const res2 = await handleCiRequest({
        method: 'POST',
        subPath: '/webhooks/exotel',
        headers: { 'x-mymark-signature': sig2, 'x-mymark-timestamp': ts2 },
        rawBody,
        body: payload,
        query: {},
      });
      expect(res2.status).toBe(200);
      expect((res2.payload as { wasDuplicate: boolean }).wasDuplicate).toBe(true);
    } finally {
      if (prevSecret === undefined) delete process.env.WEBHOOK_SIGNING_SECRET;
      else process.env.WEBHOOK_SIGNING_SECRET = prevSecret;
    }
  });
});
