// ============================================================================
// MyMark Conversation Intelligence — API Request Handlers
// Uses real cryptographic Firebase Auth (server/auth.ts) and HMAC-SHA256
// webhook verification (server/security.ts), supporting both 2-step
// approve->execute API flows and 1-click UI approvals, multi-industry demos,
// review status updates, and human QA sign-off endpoints.
// ============================================================================

import fs from 'fs';
import path from 'path';
import {
  AuthenticatedPrincipal,
  IndustryPresetId,
  PolicyApprovalStatus,
  PolicyPrecedenceLevel,
  SupportedCiLanguage,
  TenantRole,
} from '../src/types/ci';
import {
  assertPermission,
  authenticateRequest,
  AuthError,
  SANDBOX_TENANT_ID,
} from './auth';
import { ciStore } from './ciStore';
import { INDUSTRY_PRESETS } from './industryPresets';
import { IngestInteractionPayload } from './ingestion';
import {
  getWebhookSigningSecret,
  hasTenantPermission,
  verifyWebhookSignature,
} from './security';

export interface CiHttpRequest {
  method: string;
  subPath: string;
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  body: Record<string, unknown>;
  query: Record<string, string | undefined>;
}

export interface CiHttpResponse {
  status: number;
  payload: unknown;
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return direct[0];
  return direct;
}

const VALID_ROLES = new Set<TenantRole>([
  'tenant_admin',
  'ops_manager',
  'approver',
  'analyst',
  'reviewer',
  'auditor',
]);

function mapSandboxRoleHeader(rawRole?: string): TenantRole | undefined {
  if (!rawRole) return undefined;
  const r = rawRole.trim().toLowerCase();
  if (VALID_ROLES.has(r as TenantRole)) return r as TenantRole;
  if (r === 'operations_manager') return 'ops_manager';
  if (r === 'compliance_reviewer') return 'approver';
  if (r === 'viewer') return 'auditor';
  return undefined;
}

export async function handleCiRequest(req: CiHttpRequest): Promise<CiHttpResponse> {
  const method = req.method.toUpperCase();
  const subPath = req.subPath.replace(/\/+$/, '') || '/';

  try {
    // 1. Inbound Verified HMAC Webhook (supports /webhooks/interaction & /webhooks/:provider)
    const webhookMatch = subPath.match(/^\/webhooks\/([^/]+)$/);
    if (method === 'POST' && webhookMatch) {
      const providerSlug = decodeURIComponent(webhookMatch[1]);
      const signature = getHeader(req.headers, 'x-mymark-signature');
      const timestamp = getHeader(req.headers, 'x-mymark-timestamp');
      const tenantId = (
        getHeader(req.headers, 'x-mymark-tenant-id') ||
        getHeader(req.headers, 'x-mymark-tenant') ||
        (typeof req.body.tenantId === 'string' && req.body.tenantId.trim()) ||
        SANDBOX_TENANT_ID
      ).trim();

      const verification = verifyWebhookSignature({
        rawBody: req.rawBody,
        signatureHeader: signature,
        timestampHeader: timestamp,
        secret: getWebhookSigningSecret(),
      });

      if (!verification.valid) {
        ciStore.recordAudit({
          tenantId,
          actorId: 'webhook_unverified',
          actorEmail: `webhook@${providerSlug}`,
          actorRole: 'webhook_system',
          action: 'webhook.signature_rejected',
          resourceType: 'interaction',
          resourceId: 'webhook',
          outcome: 'denied',
          details: verification.reason || 'Webhook verification failed.',
        });
        return {
          status: 401,
          payload: {
            error: verification.reason || 'Invalid webhook signature.',
            code: verification.code || 'WEBHOOK_AUTH_FAILED',
          },
        };
      }

      const payload = req.body as unknown as IngestInteractionPayload;
      if (!payload.sourceProvider) {
        payload.sourceProvider = `Webhook (${providerSlug})`;
      }

      const actor = {
        id: 'webhook_verified',
        email: `webhook@${payload.sourceProvider || providerSlug}`,
        role: 'webhook_system' as const,
      };

      const { interaction, duplicate, wasDuplicate } = ciStore.ingestInteraction({
        tenantId,
        payload,
        actor,
      });

      let bundle = ciStore.buildBundle(tenantId, interaction.interactionId);
      if (!duplicate) {
        const analysed = await ciStore.analyzeInteraction({
          tenantId,
          interactionId: interaction.interactionId,
          principal: {
            uid: 'webhook_verified',
            email: actor.email,
            displayName: `Webhook (${providerSlug})`,
            role: 'ops_manager',
            tenantId,
            authMode: 'sandbox_preview',
          },
        });
        bundle = analysed.bundle;
      }

      return {
        status: duplicate ? 200 : 201,
        payload: {
          status: duplicate ? 'duplicate_ignored' : 'ingested',
          duplicate,
          wasDuplicate,
          interaction: bundle.interaction,
          bundle,
        },
      };
    }

    // All remaining endpoints require authenticated caller + tenant scope
    const caller = await authenticateRequest({
      authorizationHeader: getHeader(req.headers, 'authorization'),
      tenantIdHeader:
        getHeader(req.headers, 'x-mymark-tenant-id') || getHeader(req.headers, 'x-tenant-id'),
      sandboxPreviewHeader:
        getHeader(req.headers, 'x-mymark-sandbox-preview') ||
        getHeader(req.headers, 'x-sandbox-preview'),
    });

    // In Sandbox Preview mode ONLY, allow X-CI-Role header to simulate RBAC roles cleanly
    const sandboxRole =
      caller.authMode === 'sandbox_preview'
        ? mapSandboxRoleHeader(getHeader(req.headers, 'x-ci-role'))
        : undefined;

    const principal: AuthenticatedPrincipal = {
      uid: caller.uid,
      email: caller.email,
      displayName: caller.displayName,
      role: sandboxRole ?? caller.role,
      tenantId: caller.tenantId,
      authMode: caller.authMode,
    };

    const effectiveCaller = { ...caller, role: principal.role };

    // 2. Full Tenant Workspace Snapshot
    if (method === 'GET' && subPath === '/workspace') {
      assertPermission(effectiveCaller, 'view_intelligence');
      return {
        status: 200,
        payload: ciStore.getWorkspaceSnapshot(principal),
      };
    }

    // 2b. Customer Pulse Direct Endpoint
    if (method === 'GET' && subPath === '/pulse') {
      assertPermission(effectiveCaller, 'view_intelligence');
      return {
        status: 200,
        payload: ciStore.computeCustomerPulse(principal.tenantId),
      };
    }

    // 3. Ingest Completed Interaction (Authenticated UI / API)
    if (method === 'POST' && subPath === '/interactions/ingest') {
      assertPermission(effectiveCaller, 'ingest_interaction');

      const payload = req.body as unknown as IngestInteractionPayload;
      const { interaction, duplicate, wasDuplicate } = ciStore.ingestInteraction({
        tenantId: principal.tenantId,
        payload,
        actor: { id: principal.uid, email: principal.email, role: principal.role },
      });

      let analysis = null;
      let actions = null;
      let bundle = ciStore.buildBundle(principal.tenantId, interaction.interactionId);
      if (req.body.autoAnalyse === true && !duplicate) {
        const res = await ciStore.analyzeInteraction({
          tenantId: principal.tenantId,
          interactionId: interaction.interactionId,
          principal,
        });
        analysis = res.analysis;
        actions = res.actions;
        bundle = res.bundle;
      }

      return {
        status: duplicate ? 200 : 201,
        payload: { duplicate, wasDuplicate, interaction: bundle.interaction, analysis, actions, bundle },
      };
    }

    // 4a. Multi-Industry Demo Scenario Trigger (Enterprise SaaS, Healthcare, Logistics, Ambiguous)
    if (method === 'POST' && subPath === '/demo/multi-industry-scenario') {
      assertPermission(effectiveCaller, 'ingest_interaction');

      const scenario = String(req.body.scenario || 'enterprise_saas');
      const suffix = `${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 100)}`;

      let payload: IngestInteractionPayload;
      if (scenario === 'healthcare') {
        payload = {
          externalInteractionId: `HLTH-FEED-${suffix}`,
          sourceProvider: 'MedBridge Clinical Inbox (Post-Interaction)',
          sourceType: 'email_gateway',
          channel: 'customer_email',
          businessDomain: 'Healthcare & HealthTech',
          identityClaims: {
            claimedName: 'Dr. Karthik Menon',
            customerId: 'CUST-HLTH-6201',
            applicationId: 'CASE-HLTH-2026-6201',
          },
          segments: [
            {
              speaker: 'customer',
              speakerLabel: 'Dr. Karthik Menon (Apollo Care)',
              startSec: 0,
              endSec: 16,
              text: 'Our HL7 FHIR diagnostic report feed for CASE-HLTH-2026-6201 has been stuck for 19 hours. Outpatient lab results are delayed and clinicians need sync restored by today EOD.',
              transcriptConfidence: 0.96,
            },
            {
              speaker: 'agent',
              speakerLabel: 'Clinical Support Specialist',
              startSec: 17,
              endSec: 26,
              text: 'Thank you Dr. Menon. I will submit the redacted interface diagnostics to Clinical Systems Engineering and send a status update within 2 hours.',
              transcriptConfidence: 0.95,
            },
          ],
        };
      } else if (scenario === 'logistics') {
        payload = {
          externalInteractionId: `LOG-SHIP-${suffix}`,
          sourceProvider: 'FreightDesk Contact Centre Recorder',
          sourceType: 'contact_centre_executive',
          channel: 'human_voice_call',
          businessDomain: 'Logistics & Supply Chain',
          identityClaims: {
            claimedName: 'Meera Kulkarni',
            customerId: 'CUST-MFG-4105',
            applicationId: 'SHIP-MFG-2026-4105',
          },
          segments: [
            {
              speaker: 'customer',
              speakerLabel: 'Meera Kulkarni (Vanguard Cold-Chain)',
              startSec: 0,
              endSec: 15,
              text: 'Consignment SHIP-MFG-2026-4105 has been on cold chain warehouse hold for 28 hours with a temperature excursion alert. Very frustrating — please re-dispatch urgently before 6 PM.',
              transcriptConfidence: 0.94,
            },
            {
              speaker: 'agent',
              speakerLabel: 'Control Tower Executive',
              startSec: 16,
              endSec: 25,
              text: 'Understood Ms. Kulkarni. We are escalating SHIP-MFG-2026-4105 to the Freight Control Tower and will confirm priority carrier dispatch.',
              transcriptConfidence: 0.95,
            },
          ],
        };
      } else if (scenario === 'ambiguous_category') {
        payload = {
          externalInteractionId: `GEN-CHAT-${suffix}`,
          sourceProvider: 'Enterprise Web Chat Archive',
          sourceType: 'chat_platform',
          channel: 'chat_conversation',
          businessDomain: 'General Enterprise',
          identityClaims: { customerId: 'CUST-SAAS-7710' },
          segments: [
            {
              speaker: 'customer',
              speakerLabel: 'Priya Nair',
              startSec: 0,
              endSec: 10,
              text: 'Hi team, we wanted to share general observations about the partner conference booth schedule and speaker briefing deck.',
              transcriptConfidence: 0.95,
            },
          ],
        };
      } else {
        payload = {
          externalInteractionId: `SAAS-SSO-${suffix}`,
          sourceProvider: 'CloudMeet AI Recorder (Post-Call)',
          sourceType: 'meeting_recorder',
          channel: 'meeting_transcript',
          businessDomain: 'Enterprise SaaS',
          identityClaims: {
            claimedName: 'Priya Nair',
            customerId: 'CUST-SAAS-7710',
            applicationId: 'SUB-SAAS-2026-7710',
          },
          segments: [
            {
              speaker: 'customer',
              speakerLabel: 'Priya Nair (VP Engineering)',
              startSec: 0,
              endSec: 16,
              text: 'Hamara production SSO outage chal raha hai since morning on SUB-SAAS-2026-7710. SAML login broken hai aur 11 hours ho gaye — 240 engineers blocked hain. Urgent fix chahiye by today EOD, warna renewal risk hoga.',
              transcriptConfidence: 0.94,
            },
            {
              speaker: 'agent',
              speakerLabel: 'Customer Success Manager',
              startSec: 17,
              endSec: 26,
              text: 'We completely understand the urgency Priya. I am escalating SUB-SAAS-2026-7710 to Tier-2 Engineering for SAML rotation and will follow up within 2 hours.',
              transcriptConfidence: 0.95,
            },
          ],
        };
      }

      const { interaction } = ciStore.ingestInteraction({
        tenantId: principal.tenantId,
        payload,
        actor: { id: principal.uid, email: principal.email, role: principal.role },
      });

      const result = await ciStore.analyzeInteraction({
        tenantId: principal.tenantId,
        interactionId: interaction.interactionId,
        principal,
      });

      return { status: 201, payload: { ...result } };
    }

    // 4b. Curated Customer Operations Showcase Pack — sandbox tenant only
    if (method === 'POST' && subPath === '/demo/showcase-pack') {
      assertPermission(effectiveCaller, 'ingest_interaction');
      if (principal.tenantId !== SANDBOX_TENANT_ID) {
        throw new AuthError('The Showcase Pack can be loaded only into the MyMark sandbox workspace.', 403, 'SHOWCASE_SANDBOX_ONLY');
      }
      if (principal.role !== 'tenant_admin' && principal.role !== 'ops_manager') {
        throw new AuthError('A tenant administrator or operations manager must load the Showcase Pack.', 403, 'SHOWCASE_ADMIN_REQUIRED');
      }

      type ShowcaseRecord = {
        externalInteractionId: string;
        channel: string;
        industry: string;
        customer: {
          claimedName?: string;
          name?: string;
          customerId?: string;
          accountId?: string;
        };
        transcript: { speaker: 'customer' | 'agent' | 'system'; language?: string; text: string }[];
        operationalRecord?: { recordId?: string };
      };
      const packPath = path.resolve(process.cwd(), 'demo/ci-showcase-pack.json');
      const pack = JSON.parse(fs.readFileSync(packPath, 'utf8')) as { packName: string; packVersion: string; records: ShowcaseRecord[] };
      const results = [];

      for (const record of pack.records) {
        const operationalId = record.operationalRecord?.recordId || '';
        const identityClaims = {
          claimedName: record.customer.claimedName || record.customer.name,
          ...(record.customer.customerId ? { customerId: record.customer.customerId } : {}),
          ...(record.customer.accountId ? { accountId: record.customer.accountId } : {}),
          ...(operationalId.startsWith('APP-') || operationalId.startsWith('SUB-') || operationalId.startsWith('CASE-')
            ? { applicationId: operationalId }
            : {}),
          ...(operationalId.startsWith('ORD-') || operationalId.startsWith('SHIP-')
            ? { orderId: operationalId }
            : {}),
          ...(operationalId.startsWith('CASE-') ? { caseId: operationalId } : {}),
        };
        const payload: IngestInteractionPayload = {
          externalInteractionId: record.externalInteractionId,
          sourceProvider: 'MyMark Showcase Pack',
          sourceType: 'manual_transcript_upload',
          channel: record.channel as IngestInteractionPayload['channel'],
          businessDomain: record.industry,
          customerRef: record.customer.customerId,
          customerName: record.customer.name || record.customer.claimedName,
          identityClaims,
          segments: record.transcript.map((segment) => ({
            speaker: segment.speaker,
            speakerLabel: segment.speaker === 'customer' ? (record.customer.name || record.customer.claimedName || 'Customer') : segment.speaker === 'agent' ? 'MyMark Support Agent' : 'System',
            text: segment.text,
          })),
          metadata: {
            showcasePack: pack.packName,
            showcasePackVersion: pack.packVersion,
            showcaseIndustry: record.industry,
          },
        };
        const ingested = ciStore.ingestInteraction({
          tenantId: principal.tenantId,
          payload,
          actor: principal,
        });
        const analysed = ingested.bundle.analysis
          ? {
              interaction: ingested.bundle.interaction,
              analysis: ingested.bundle.analysis,
              actions: ingested.bundle.actions,
              bundle: ingested.bundle,
            }
          : await ciStore.analyzeInteraction({
              tenantId: principal.tenantId,
              interactionId: ingested.bundle.interaction.interactionId,
              principal,
            });
        results.push({
          wasDuplicate: ingested.wasDuplicate,
          interaction: analysed.interaction,
          analysis: analysed.analysis,
          actions: analysed.actions,
        });
      }

      return { status: 200, payload: { count: results.length, results } };
    }

    // 4c. Preserved Telugu/Tenglish Financial-Services Fixture Scenario (HTTP 200 with bundle)
    if (method === 'POST' && subPath === '/demo/telugu-support-scenario') {
      assertPermission(effectiveCaller, 'ingest_interaction');
      const result = await ciStore.runTeluguSupportDemoScenario(principal.tenantId, principal);
      return { status: 200, payload: { ...result } };
    }

    // 5. Analyse Completed Interaction
    const analyseMatch = subPath.match(/^\/interactions\/([^/]+)\/analyse$/);
    if (method === 'POST' && analyseMatch) {
      assertPermission(effectiveCaller, 'ingest_interaction');
      const interactionId = decodeURIComponent(analyseMatch[1]);
      const result = await ciStore.analyzeInteraction({
        tenantId: principal.tenantId,
        interactionId,
        principal,
      });
      return { status: 200, payload: { ...result } };
    }

    // 5b. Update Interaction Human Review Status
    const reviewMatch = subPath.match(/^\/interactions\/([^/]+)\/review$/);
    if (method === 'POST' && reviewMatch) {
      assertPermission(effectiveCaller, 'ingest_interaction');
      const interactionId = decodeURIComponent(reviewMatch[1]);
      const reviewStatus = req.body.reviewStatus;
      if (
        reviewStatus !== 'pending_review' &&
        reviewStatus !== 'reviewed' &&
        reviewStatus !== 'escalated'
      ) {
        return { status: 400, payload: { error: 'Invalid reviewStatus.', code: 'INVALID_INPUT' } };
      }
      const interaction = ciStore.updateInteractionReviewStatus({
        tenantId: principal.tenantId,
        interactionId,
        reviewStatus,
        principal,
      });
      return { status: 200, payload: { interaction } };
    }

    // 6a. Approve or Reject Proposed Action
    const actionDecisionMatch = subPath.match(/^\/actions\/([^/]+)\/(approve|reject)$/);
    if (method === 'POST' && actionDecisionMatch) {
      const actionId = decodeURIComponent(actionDecisionMatch[1]);
      const decision = actionDecisionMatch[2] as 'approve' | 'reject';
      const executeImmediately = req.body.executeImmediately === true;
      const outcome = ciStore.decideAction({
        tenantId: principal.tenantId,
        actionId,
        decision,
        executeImmediately,
        reason: typeof req.body.reason === 'string' ? req.body.reason : undefined,
        principal,
      });
      return {
        status: outcome.httpStatus,
        payload: {
          ok: outcome.ok,
          message: outcome.message,
          action: outcome.action,
          bundle: outcome.bundle,
          handoffRecord: 'handoffRecord' in outcome ? outcome.handoffRecord : undefined,
          executionRecord: 'executionRecord' in outcome ? outcome.executionRecord : undefined,
          idempotentReplay: 'idempotentReplay' in outcome ? outcome.idempotentReplay : false,
        },
      };
    }

    // 6b. Execute Approved Proposed Action (2-step governed execution + Tier 4 hard-block)
    const actionExecMatch = subPath.match(/^\/actions\/([^/]+)\/execute$/);
    if (method === 'POST' && actionExecMatch) {
      if (!hasTenantPermission(principal.role, 'execute_sandbox_actions')) {
        return {
          status: 403,
          payload: { error: 'Your role cannot execute governed actions.', code: 'FORBIDDEN' },
        };
      }
      const actionId = decodeURIComponent(actionExecMatch[1]);
      const outcome = ciStore.executeAction({
        tenantId: principal.tenantId,
        actionId,
        principal,
        requestedActionTypeOverride:
          typeof req.body.actionType === 'string' ? req.body.actionType : undefined,
      });
      return {
        status: outcome.httpStatus,
        payload: {
          ok: outcome.ok,
          message: outcome.message,
          action: outcome.action,
          bundle: outcome.bundle,
          handoffRecord: 'handoffRecord' in outcome ? outcome.handoffRecord : undefined,
          executionRecord: 'executionRecord' in outcome ? outcome.executionRecord : undefined,
          idempotentReplay: 'idempotentReplay' in outcome ? outcome.idempotentReplay : false,
        },
      };
    }

    // 7. Create Policy Document
    if (method === 'POST' && subPath === '/policies') {
      assertPermission(effectiveCaller, 'manage_policies');
      const docId = String(req.body.docId || '').trim();
      const title = String(req.body.title || '').trim();
      const category = String(req.body.category || 'general_review').trim();
      const department = String(req.body.department || 'Operations Review Queue').trim();
      const clauseBody = String(req.body.clauseBody || '').trim();
      if (!docId || !title || !clauseBody) {
        return {
          status: 400,
          payload: { error: 'docId, title, and clauseBody are required.', code: 'INVALID_INPUT' },
        };
      }

      const validStatuses: PolicyApprovalStatus[] = ['approved', 'draft', 'expired', 'superseded'];
      const approvalStatus: PolicyApprovalStatus = validStatuses.includes(
        req.body.approvalStatus as PolicyApprovalStatus
      )
        ? (req.body.approvalStatus as PolicyApprovalStatus)
        : 'draft';

      const validPrecedence: PolicyPrecedenceLevel[] = [
        'regulatory',
        'corporate_policy',
        'business_unit',
        'product_rule',
        'department_sop',
        'local_workflow',
      ];
      const precedenceLevel: PolicyPrecedenceLevel = validPrecedence.includes(
        req.body.precedenceLevel as PolicyPrecedenceLevel
      )
        ? (req.body.precedenceLevel as PolicyPrecedenceLevel)
        : 'department_sop';

      const doc = ciStore.addPolicy(principal.tenantId, principal, {
        docId,
        title,
        version: String(req.body.version || '1.0').trim(),
        industryTag:
          typeof req.body.industryTag === 'string' && req.body.industryTag.trim()
            ? req.body.industryTag.trim()
            : ciStore.getTenantConfig(principal.tenantId).industryDomain,
        category,
        department,
        owner: String(req.body.owner || principal.displayName).trim(),
        precedenceLevel,
        approvalStatus,
        effectiveDate:
          typeof req.body.effectiveDate === 'string'
            ? req.body.effectiveDate
            : '2026-01-01T00:00:00.000Z',
        expiryDate:
          typeof req.body.expiryDate === 'string'
            ? req.body.expiryDate
            : '2028-12-31T23:59:59.000Z',
        jurisdiction: String(req.body.jurisdiction || 'Global').trim(),
        sections: [
          {
            clauseId: '1.1',
            heading: String(req.body.clauseHeading || 'Primary Policy Rule').trim(),
            body: clauseBody,
            slaHours:
              typeof req.body.slaHours === 'number' && req.body.slaHours > 0
                ? req.body.slaHours
                : undefined,
            requiredDepartment: department,
          },
        ],
      });

      return { status: 201, payload: { policy: doc } };
    }

    // 8. Update Policy Approval Status
    const policyStatusMatch = subPath.match(/^\/policies\/([^/]+)\/status$/);
    if (method === 'POST' && policyStatusMatch) {
      assertPermission(effectiveCaller, 'manage_policies');
      const docId = decodeURIComponent(policyStatusMatch[1]);
      const nextStatus = req.body.approvalStatus as PolicyApprovalStatus;
      if (!['approved', 'draft', 'expired', 'superseded'].includes(nextStatus)) {
        return { status: 400, payload: { error: 'Invalid approvalStatus.', code: 'INVALID_INPUT' } };
      }
      const updated = ciStore.updatePolicyStatus(principal.tenantId, principal, docId, nextStatus);
      if (!updated) {
        return { status: 404, payload: { error: 'Policy not found.', code: 'NOT_FOUND' } };
      }
      return { status: 200, payload: { policy: updated } };
    }

    // 9. Update Tenant Configuration
    if (method === 'POST' && subPath === '/tenant/config') {
      assertPermission(effectiveCaller, 'manage_tenant');
      const validLangs: SupportedCiLanguage[] = ['en', 'hi', 'te', 'ta', 'kn', 'ml'];
      const requestedPreset =
        typeof req.body.industryPresetId === 'string' &&
        req.body.industryPresetId in INDUSTRY_PRESETS
          ? (req.body.industryPresetId as IndustryPresetId)
          : undefined;

      const updated = ciStore.updateTenantConfig(principal.tenantId, principal, {
        organizationName:
          typeof req.body.organizationName === 'string' ? req.body.organizationName : undefined,
        industryPresetId: requestedPreset,
        industryDomain:
          typeof req.body.industryDomain === 'string' ? req.body.industryDomain : undefined,
        terminology:
          req.body.terminology && typeof req.body.terminology === 'object'
            ? (req.body.terminology as TenantConfigPatch['terminology'])
            : undefined,
        reportingLanguage: validLangs.includes(req.body.reportingLanguage as SupportedCiLanguage)
          ? (req.body.reportingLanguage as SupportedCiLanguage)
          : undefined,
        interactionCategories: Array.isArray(req.body.interactionCategories)
          ? req.body.interactionCategories.map(String)
          : undefined,
        issueCategories: Array.isArray(req.body.issueCategories)
          ? req.body.issueCategories.map(String)
          : undefined,
        minCohortSize:
          typeof req.body.minCohortSize === 'number' ? req.body.minCohortSize : undefined,
        retentionDays:
          typeof req.body.retentionDays === 'number' ? req.body.retentionDays : undefined,
        workflowSettings:
          req.body.workflowSettings && typeof req.body.workflowSettings === 'object'
            ? (req.body.workflowSettings as TenantConfigPatch['workflowSettings'])
            : undefined,
      });

      return { status: 200, payload: { tenantConfig: updated } };
    }

    // 10. Execute Automated QA Evaluation Benchmark
    if (method === 'POST' && subPath === '/evaluate') {
      assertPermission(effectiveCaller, 'ingest_interaction');
      const benchmarkId = String(req.body.benchmarkId || '').trim();
      if (!benchmarkId) {
        return { status: 400, payload: { error: 'benchmarkId is required.', code: 'INVALID_INPUT' } };
      }
      const run = await ciStore.runEvaluationBenchmark({
        tenantId: principal.tenantId,
        benchmarkId,
        principal,
      });
      return { status: 200, payload: { run } };
    }

    // 10b. Record Human QA Review Sign-Off on Benchmark Run
    const evalReviewMatch = subPath.match(/^\/evaluate\/([^/]+)\/human-review$/);
    if (method === 'POST' && evalReviewMatch) {
      assertPermission(effectiveCaller, 'approve_actions');
      const runId = decodeURIComponent(evalReviewMatch[1]);
      const status = req.body.status;
      if (status !== 'human_verified' && status !== 'human_rejected') {
        return {
          status: 400,
          payload: { error: 'status must be human_verified or human_rejected.', code: 'INVALID_INPUT' },
        };
      }
      const updated = ciStore.recordEvalHumanReview({
        tenantId: principal.tenantId,
        runId,
        status,
        notes: typeof req.body.notes === 'string' ? req.body.notes : undefined,
        principal,
      });
      if (!updated) {
        return { status: 404, payload: { error: 'Evaluation run not found.', code: 'NOT_FOUND' } };
      }
      return { status: 200, payload: { run: updated } };
    }

    // 11. Reset Sandbox Workspace (Tenant Admin only)
    if (method === 'POST' && subPath === '/workspace/reset') {
      assertPermission(effectiveCaller, 'manage_tenant');
      ciStore.resetTenant(principal.tenantId);
      return {
        status: 200,
        payload: ciStore.getWorkspaceSnapshot(principal) as unknown as Record<string, unknown>,
      };
    }

    return {
      status: 404,
      payload: { error: `Unknown CI endpoint: ${method} ${subPath}`, code: 'NOT_FOUND' },
    };
  } catch (err) {
    if (err instanceof AuthError) {
      return {
        status: err.statusCode,
        payload: { error: err.message, code: err.code },
      };
    }
    const msg = err instanceof Error ? err.message : 'Unexpected Conversation Intelligence error.';
    return {
      status: 400,
      payload: { error: msg.slice(0, 260), code: 'CI_REQUEST_ERROR' },
    };
  }
}

interface TenantConfigPatch {
  terminology?: {
    customerLabel: string;
    interactionLabel: string;
    findingLabel: string;
    handoffLabel: string;
  };
  workflowSettings?: {
    requireApprovalForCrmPublication: boolean;
    requireApprovalForResolveIqHandoff: boolean;
    flagUnknownCategoryForHumanReview: boolean;
    strictVerifiedIdCorrelation: boolean;
  };
}
