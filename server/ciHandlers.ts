import { AllowedActionType, PolicyApprovalStatus, PolicyPrecedenceLevel } from '../src/types/ci';
import {
  assertPermission,
  AuthError,
  authenticateRequest,
  SANDBOX_TENANT_ID,
  VerifiedCaller,
} from './auth';
import { ciStore } from './ciStore';
import { sandboxCrmErpConnector } from './connectors/sandboxCrmErp';
import { isRestrictedAction } from './actionEngine';
import { getWebhookSigningSecret, verifyWebhookSignature } from './security';

export interface CiHttpRequest {
  method: string;
  subPath: string; // path relative to /api/ci, e.g. '/workspace', '/interactions/ingest'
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
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      return Array.isArray(v) ? v[0] : v;
    }
  }
  return undefined;
}

function toStoreActor(actor: VerifiedCaller) {
  return {
    uid: actor.uid,
    email: actor.email,
    role: actor.role,
  };
}

/**
 * Shared security-enforced Conversation Intelligence route dispatcher.
 * Used identically by Express (`server.ts`) and Netlify Functions (`netlify/functions/api.ts`).
 */
export async function handleCiRequest(req: CiHttpRequest): Promise<CiHttpResponse> {
  try {
    const { method, subPath, headers, rawBody, body, query } = req;

    // 1. Inbound Webhook Ingestion — Authenticated via HMAC-SHA256 + Timestamp Replay Protection
    const webhookMatch = subPath.match(/^\/webhooks\/([a-zA-Z0-9_-]{2,40})$/);
    if (method === 'POST' && webhookMatch) {
      const provider = webhookMatch[1];
      const secret = getWebhookSigningSecret();
      const signature = getHeader(headers, 'x-mymark-signature');
      const timestamp = getHeader(headers, 'x-mymark-timestamp');

      const sigCheck = verifyWebhookSignature({
        rawBody,
        signatureHeader: signature,
        timestampHeader: timestamp,
        secret,
      });
      if (!sigCheck.valid) {
        return {
          status: 401,
          payload: {
            error: sigCheck.reason || 'Invalid webhook signature.',
            code: sigCheck.code || 'WEBHOOK_UNAUTHORIZED',
          },
        };
      }

      const tenantId =
        typeof body.tenantId === 'string' && body.tenantId.trim()
          ? body.tenantId.trim()
          : SANDBOX_TENANT_ID;

      const webhookActor = {
        uid: `webhook_${provider}`,
        email: `webhook-${provider}@system.mymark.local`,
        role: 'ops_manager' as const,
      };

      const { bundle, wasDuplicate } = ciStore.ingestInteraction(
        {
          tenantId,
          externalRef: String(body.externalRef || ''),
          sourceProvider: String(body.sourceProvider || provider),
          sourceChannel: (body.sourceChannel as 'ai_voice_call') || 'ai_voice_call',
          businessDomain: typeof body.businessDomain === 'string' ? body.businessDomain : undefined,
          customerRef: String(body.customerRef || 'WEBHOOK_CUSTOMER'),
          customerName: typeof body.customerName === 'string' ? body.customerName : undefined,
          verifiedIdentifiers:
            body.verifiedIdentifiers && typeof body.verifiedIdentifiers === 'object'
              ? (body.verifiedIdentifiers as Record<string, string>)
              : undefined,
          agentRef: typeof body.agentRef === 'string' ? body.agentRef : `webhook_${provider}`,
          agentType:
            (body.agentType as 'third_party_ai_caller') || 'third_party_ai_caller',
          durationSec: typeof body.durationSec === 'number' ? body.durationSec : undefined,
          mediaStorageRef:
            typeof body.mediaStorageRef === 'string' ? body.mediaStorageRef : undefined,
          consentMetadata:
            body.consentMetadata && typeof body.consentMetadata === 'object'
              ? (body.consentMetadata as {
                  recordingNoticeProvided: boolean;
                  consentStatus: 'captured' | 'not_supplied' | 'declined';
                })
              : undefined,
          isSandboxData: Boolean(body.isSandboxData ?? true),
          segments: Array.isArray(body.segments) ? (body.segments as never[]) : undefined,
          rawTranscriptText:
            typeof body.rawTranscriptText === 'string' ? body.rawTranscriptText : undefined,
        },
        webhookActor
      );

      let finalBundle = bundle;
      if (body.autoAnalyze !== false && !bundle.analysis) {
        finalBundle = await ciStore.analyzeInteraction(
          tenantId,
          bundle.interaction.interactionId,
          webhookActor,
          { preferLiveGemini: false }
        );
      }

      return {
        status: wasDuplicate ? 200 : 201,
        payload: {
          wasDuplicate,
          interactionId: finalBundle.interaction.interactionId,
          bundle: finalBundle,
        },
      };
    }

    // All other /api/ci/* endpoints require verified Firebase ID token + Tenant RBAC
    const actor = await authenticateRequest({
      authorizationHeader: getHeader(headers, 'authorization'),
      tenantIdHeader: getHeader(headers, 'x-mymark-tenant-id') || query.tenantId,
      sandboxPreviewHeader: getHeader(headers, 'x-mymark-sandbox-preview'),
    });

    // 2. GET /api/ci/workspace
    if (method === 'GET' && subPath === '/workspace') {
      assertPermission(actor, 'view_intelligence');
      const snapshot = ciStore.getWorkspaceSnapshot(actor.tenantId);
      return {
        status: 200,
        payload: {
          actor: {
            uid: actor.uid,
            email: actor.email,
            tenantId: actor.tenantId,
            role: actor.role,
            isSandboxPreview: actor.authMode === 'sandbox_preview',
          },
          ...snapshot,
        },
      };
    }

    // 3. GET /api/ci/pulse
    if (method === 'GET' && subPath === '/pulse') {
      assertPermission(actor, 'view_intelligence');
      return {
        status: 200,
        payload: ciStore.computeCustomerPulse(actor.tenantId),
      };
    }

    // 4. POST /api/ci/interactions/ingest
    if (method === 'POST' && subPath === '/interactions/ingest') {
      assertPermission(actor, 'ingest_interaction');
      const { bundle, wasDuplicate } = ciStore.ingestInteraction(
        {
          tenantId: actor.tenantId,
          externalRef: String(body.externalRef || `MANUAL-${Date.now()}`),
          sourceProvider: String(body.sourceProvider || 'Manual Transcript Ingestion'),
          sourceChannel: (body.sourceChannel as 'manual_entry') || 'manual_entry',
          businessDomain: typeof body.businessDomain === 'string' ? body.businessDomain : undefined,
          customerRef: String(body.customerRef || 'UNVERIFIED'),
          customerName: typeof body.customerName === 'string' ? body.customerName : undefined,
          verifiedIdentifiers:
            body.verifiedIdentifiers && typeof body.verifiedIdentifiers === 'object'
              ? (body.verifiedIdentifiers as Record<string, string>)
              : undefined,
          agentRef: typeof body.agentRef === 'string' ? body.agentRef : 'external_agent',
          agentType:
            (body.agentType as 'third_party_ai_caller') || 'third_party_ai_caller',
          durationSec: typeof body.durationSec === 'number' ? body.durationSec : undefined,
          mediaStorageRef:
            typeof body.mediaStorageRef === 'string' ? body.mediaStorageRef : undefined,
          consentMetadata:
            body.consentMetadata && typeof body.consentMetadata === 'object'
              ? (body.consentMetadata as {
                  recordingNoticeProvided: boolean;
                  consentStatus: 'captured' | 'not_supplied' | 'declined';
                })
              : undefined,
          isSandboxData: Boolean(body.isSandboxData ?? true),
          segments: Array.isArray(body.segments) ? (body.segments as never[]) : undefined,
          rawTranscriptText:
            typeof body.rawTranscriptText === 'string' ? body.rawTranscriptText : undefined,
        },
        toStoreActor(actor)
      );

      let finalBundle = bundle;
      if (body.autoAnalyze !== false && !bundle.analysis) {
        finalBundle = await ciStore.analyzeInteraction(
          actor.tenantId,
          bundle.interaction.interactionId,
          toStoreActor(actor),
          { preferLiveGemini: Boolean(body.preferLiveGemini) }
        );
      }

      return {
        status: wasDuplicate ? 200 : 201,
        payload: { wasDuplicate, bundle: finalBundle },
      };
    }

    // 5. POST /api/ci/interactions/:id/analyze
    const analyzeMatch = subPath.match(/^\/interactions\/([a-zA-Z0-9_-]+)\/analyze$/);
    if (method === 'POST' && analyzeMatch) {
      assertPermission(actor, 'view_intelligence');
      const interactionId = analyzeMatch[1];
      const bundle = await ciStore.analyzeInteraction(
        actor.tenantId,
        interactionId,
        toStoreActor(actor),
        { preferLiveGemini: Boolean(body.preferLiveGemini) }
      );
      return { status: 200, payload: { bundle } };
    }

    // 6. POST /api/ci/actions/:id/approve
    const approveMatch = subPath.match(/^\/actions\/([a-zA-Z0-9_-]+)\/approve$/);
    if (method === 'POST' && approveMatch) {
      assertPermission(actor, 'approve_actions');
      const bundle = ciStore.approveAction(
        actor.tenantId,
        approveMatch[1],
        toStoreActor(actor)
      );
      return { status: 200, payload: { bundle } };
    }

    // 7. POST /api/ci/actions/:id/reject
    const rejectMatch = subPath.match(/^\/actions\/([a-zA-Z0-9_-]+)\/reject$/);
    if (method === 'POST' && rejectMatch) {
      assertPermission(actor, 'approve_actions');
      const reason = typeof body.reason === 'string' ? body.reason : 'Rejected by reviewer.';
      const bundle = ciStore.rejectAction(
        actor.tenantId,
        rejectMatch[1],
        reason,
        toStoreActor(actor)
      );
      return { status: 200, payload: { bundle } };
    }

    // 8. POST /api/ci/actions/:id/execute
    const executeMatch = subPath.match(/^\/actions\/([a-zA-Z0-9_-]+)\/execute$/);
    if (method === 'POST' && executeMatch) {
      assertPermission(actor, 'execute_sandbox_actions');
      // Also guard direct restricted actionType test requests
      if (
        typeof body.actionType === 'string' &&
        isRestrictedAction(body.actionType as AllowedActionType)
      ) {
        return {
          status: 403,
          payload: {
            error: `Action "${body.actionType}" is Tier 4 RESTRICTED and permanently blocked from automated execution.`,
            code: 'RESTRICTED_ACTION_PROHIBITED',
          },
        };
      }
      const { bundle, executionRecord } = ciStore.executeAction(
        actor.tenantId,
        executeMatch[1],
        toStoreActor(actor)
      );
      if (executionRecord.status === 'blocked') {
        return {
          status: 403,
          payload: {
            error: executionRecord.externalResponseSummary,
            code: 'RESTRICTED_ACTION_PROHIBITED',
            bundle,
            executionRecord,
          },
        };
      }
      return { status: 200, payload: { bundle, executionRecord } };
    }

    // 9. POST /api/ci/policies
    if (method === 'POST' && subPath === '/policies') {
      assertPermission(actor, 'manage_policies');
      const docId = String(body.docId || `POL-CUSTOM-${Date.now().toString().slice(-4)}`);
      const title = String(body.title || '').trim();
      if (!title) {
        return {
          status: 400,
          payload: { error: 'Policy title is required.', code: 'INVALID_INPUT' },
        };
      }
      const approvalStatus: PolicyApprovalStatus =
        body.approvalStatus === 'approved' && actor.role === 'tenant_admin'
          ? 'approved'
          : 'draft';
      const created = ciStore.addPolicy(
        actor.tenantId,
        {
          docId,
          title,
          category: String(body.category || 'application_support'),
          owner: String(body.owner || actor.email),
          department: String(body.department || 'Application Support'),
          version: String(body.version || '1.0'),
          effectiveDate: String(body.effectiveDate || new Date().toISOString()),
          expiryDate: String(
            body.expiryDate || new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString()
          ),
          approvalStatus,
          approvedBy: approvalStatus === 'approved' ? actor.email : undefined,
          approvedAt: approvalStatus === 'approved' ? new Date().toISOString() : undefined,
          precedenceLevel: (body.precedenceLevel as PolicyPrecedenceLevel) || 'department_sop',
          geography: String(body.geography || 'India'),
          businessUnit: String(body.businessUnit || 'Enterprise Operations'),
          sourceRef: String(body.sourceRef || `uploaded/${docId}.md`),
          accessClassification: 'internal',
          sections: Array.isArray(body.sections) && body.sections.length > 0
            ? (body.sections as never[])
            : [
                {
                  clauseId: '1.1',
                  heading: String(body.clauseHeading || 'Operational Policy Clause'),
                  body: String(body.clauseBody || title),
                  slaHours: typeof body.slaHours === 'number' ? body.slaHours : undefined,
                  requiredDepartment:
                    typeof body.department === 'string' ? body.department : undefined,
                },
              ],
        },
        toStoreActor(actor)
      );
      return { status: 201, payload: { policy: created } };
    }

    // 10. POST /api/ci/policies/:id/status
    const polStatusMatch = subPath.match(/^\/policies\/([a-zA-Z0-9_.-]+)\/status$/);
    if (method === 'POST' && polStatusMatch) {
      assertPermission(actor, 'approve_policies');
      const status = body.approvalStatus as PolicyApprovalStatus;
      if (!['draft', 'approved', 'superseded', 'expired'].includes(status)) {
        return {
          status: 400,
          payload: { error: 'Invalid policy approval status.', code: 'INVALID_INPUT' },
        };
      }
      const updated = ciStore.updatePolicyStatus(
        actor.tenantId,
        polStatusMatch[1],
        status,
        toStoreActor(actor)
      );
      return { status: 200, payload: { policy: updated } };
    }

    // 11. POST /api/ci/connectors/:id/health
    const connHealthMatch = subPath.match(/^\/connectors\/([a-zA-Z0-9_-]+)\/health$/);
    if (method === 'POST' && connHealthMatch) {
      assertPermission(actor, 'manage_connectors');
      const connectorId = connHealthMatch[1];
      if (connectorId.includes('sandbox')) {
        const result = sandboxCrmErpConnector.healthCheck(actor.tenantId);
        ciStore.recordAudit(
          actor.tenantId,
          toStoreActor(actor),
          'CONNECTOR_HEALTH_CHECK',
          'connector',
          connectorId,
          result.message
        );
        return { status: 200, payload: result };
      }
      return {
        status: 200,
        payload: {
          healthy: false,
          message:
            'Connector is marked Not Connected (future MyMark ecosystem contract). No external credentials configured.',
          checkedAt: new Date().toISOString(),
        },
      };
    }

    // 12. POST /api/ci/evaluate
    if (method === 'POST' && subPath === '/evaluate') {
      assertPermission(actor, 'view_intelligence');
      const benchmarkId = String(body.benchmarkId || 'bench_te_loan_support');
      const run = await ciStore.runEvaluationBenchmark(
        actor.tenantId,
        benchmarkId,
        toStoreActor(actor)
      );
      return { status: 200, payload: { run } };
    }

    // 13. POST /api/ci/demo/telugu-support-scenario
    if (method === 'POST' && subPath === '/demo/telugu-support-scenario') {
      assertPermission(actor, 'ingest_interaction');
      const result = await ciStore.runTeluguSupportDemoScenario(
        actor.tenantId,
        toStoreActor(actor),
        { preferLiveGemini: Boolean(body.preferLiveGemini) }
      );
      return { status: 200, payload: result };
    }

    // 14. POST /api/ci/tenant/config
    if (method === 'POST' && subPath === '/tenant/config') {
      assertPermission(actor, 'manage_tenant');
      const state = ciStore.getOrCreateTenant(actor.tenantId);
      if (
        typeof body.minCohortSize === 'number' &&
        body.minCohortSize >= 1 &&
        body.minCohortSize <= 100
      ) {
        state.config.minCohortSize = Math.floor(body.minCohortSize);
      }
      if (
        typeof body.retentionDays === 'number' &&
        body.retentionDays >= 7 &&
        body.retentionDays <= 365
      ) {
        state.config.retentionDays = Math.floor(body.retentionDays);
      }
      state.config.updatedAt = new Date().toISOString();
      ciStore.recordAudit(
        actor.tenantId,
        toStoreActor(actor),
        'TENANT_CONFIG_UPDATED',
        'tenant_config',
        actor.tenantId,
        `Updated tenant governance configuration (minCohortSize=${state.config.minCohortSize}, retentionDays=${state.config.retentionDays}).`
      );
      return { status: 200, payload: { tenantConfig: state.config } };
    }

    return {
      status: 404,
      payload: { error: `CI endpoint not found: ${method} /api/ci${subPath}`, code: 'NOT_FOUND' },
    };
  } catch (err) {
    if (err instanceof AuthError) {
      return {
        status: err.statusCode,
        payload: { error: err.message, code: err.code },
      };
    }
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    const isClientError =
      /not found|required|invalid|requires explicit human approval|cannot|not permitted|prohibited/i.test(
        message
      );
    return {
      status: isClientError ? 400 : 500,
      payload: {
        error: message.slice(0, 260),
        code: isClientError ? 'VALIDATION_OR_POLICY_ERROR' : 'INTERNAL_SERVER_ERROR',
      },
    };
  }
}
