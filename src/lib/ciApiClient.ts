// ============================================================================
// MyMark Conversation Intelligence — Frontend API Client
// Sends Firebase Auth Bearer token (or explicit Sandbox Preview headers)
// to server-side /api/ci/* endpoints. Never invokes Gemini directly in browser.
// ============================================================================

import {
  CiRole,
  CiWorkspaceSnapshot,
  CompletedInteraction,
  EvaluationRun,
  IndustryPresetId,
  InteractionAnalysis,
  InteractionChannel,
  InteractionSourceType,
  PolicyApprovalStatus,
  PolicyDocument,
  ProposedAction,
  SupportedCiLanguage,
  TenantConfig,
} from '../types/ci';

export interface CiAuthHeadersConfig {
  idToken?: string | null;
  sandboxPreview?: boolean;
  role?: CiRole;
  tenantId?: string;
}

export class CiApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code = 'CI_API_ERROR') {
    super(message);
    this.name = 'CiApiError';
    this.status = status;
    this.code = code;
  }
}

function buildHeaders(auth: CiAuthHeadersConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (auth.idToken) {
    headers.Authorization = `Bearer ${auth.idToken}`;
  } else if (auth.sandboxPreview) {
    headers['X-MyMark-Sandbox-Preview'] = 'true';
  }
  if (auth.role) {
    headers['X-CI-Role'] = auth.role;
  }
  if (auth.tenantId) {
    headers['X-MyMark-Tenant-Id'] = auth.tenantId;
  }
  return headers;
}

async function ciFetch<T>(
  path: string,
  auth: CiAuthHeadersConfig,
  options?: { method?: string; body?: unknown }
): Promise<T> {
  const res = await fetch(`/api/ci${path}`, {
    method: options?.method ?? 'GET',
    headers: buildHeaders(auth),
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new CiApiError(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`,
      res.status,
      typeof data.code === 'string' ? data.code : 'CI_API_ERROR'
    );
  }
  return data as T;
}

export async function fetchCiWorkspace(auth: CiAuthHeadersConfig): Promise<CiWorkspaceSnapshot> {
  return ciFetch<CiWorkspaceSnapshot>('/workspace', auth);
}

export async function runMultiIndustryDemoScenario(
  auth: CiAuthHeadersConfig,
  scenario: 'enterprise_saas' | 'healthcare' | 'logistics' | 'ambiguous_category'
): Promise<{
  interaction: CompletedInteraction;
  analysis: InteractionAnalysis;
  actions: ProposedAction[];
}> {
  return ciFetch('/demo/multi-industry-scenario', auth, {
    method: 'POST',
    body: { scenario },
  });
}

export async function runTeluguSupportDemoScenario(auth: CiAuthHeadersConfig): Promise<{
  interaction: CompletedInteraction;
  analysis: InteractionAnalysis;
  actions: ProposedAction[];
}> {
  return ciFetch('/demo/telugu-support-scenario', auth, { method: 'POST', body: {} });
}

export async function runShowcasePack(auth: CiAuthHeadersConfig): Promise<{
  count: number;
  results: {
    wasDuplicate: boolean;
    interaction: CompletedInteraction;
    analysis: InteractionAnalysis;
    actions: ProposedAction[];
  }[];
}> {
  return ciFetch('/demo/showcase-pack', auth, { method: 'POST', body: {} });
}

export async function ingestCompletedInteraction(
  auth: CiAuthHeadersConfig,
  payload: {
    externalInteractionId: string;
    sourceProvider: string;
    sourceType?: InteractionSourceType;
    channel?: InteractionChannel;
    businessDomain?: string;
    identityClaims?: {
      claimedName?: string;
      customerId?: string;
      accountId?: string;
      applicationId?: string;
      orderId?: string;
      phoneLast4?: string;
    };
    rawTranscript: string;
    autoAnalyse?: boolean;
  }
): Promise<{
  duplicate: boolean;
  interaction: CompletedInteraction;
  analysis: InteractionAnalysis | null;
  actions: ProposedAction[] | null;
}> {
  return ciFetch('/interactions/ingest', auth, { method: 'POST', body: payload });
}

export async function analyseInteractionById(
  auth: CiAuthHeadersConfig,
  interactionId: string
): Promise<{
  interaction: CompletedInteraction;
  analysis: InteractionAnalysis;
  actions: ProposedAction[];
}> {
  return ciFetch(`/interactions/${encodeURIComponent(interactionId)}/analyse`, auth, {
    method: 'POST',
    body: {},
  });
}

export async function updateInteractionReviewStatus(
  auth: CiAuthHeadersConfig,
  interactionId: string,
  reviewStatus: 'pending_review' | 'reviewed' | 'escalated'
): Promise<{ interaction: CompletedInteraction }> {
  return ciFetch(`/interactions/${encodeURIComponent(interactionId)}/review`, auth, {
    method: 'POST',
    body: { reviewStatus },
  });
}

export async function decideProposedAction(
  auth: CiAuthHeadersConfig,
  actionId: string,
  decision: 'approve' | 'reject',
  reason?: string
): Promise<{
  ok: boolean;
  message: string;
  action: ProposedAction;
  idempotentReplay?: boolean;
}> {
  return ciFetch(`/actions/${encodeURIComponent(actionId)}/${decision}`, auth, {
    method: 'POST',
    body:
      decision === 'approve'
        ? { executeImmediately: true }
        : reason
          ? { reason }
          : {},
  });
}

export async function createPolicyDocument(
  auth: CiAuthHeadersConfig,
  payload: {
    docId: string;
    title: string;
    category: string;
    department: string;
    industryTag?: string;
    version?: string;
    precedenceLevel?: string;
    approvalStatus?: PolicyApprovalStatus;
    clauseHeading?: string;
    clauseBody: string;
    slaHours?: number;
  }
): Promise<{ policy: PolicyDocument }> {
  return ciFetch('/policies', auth, { method: 'POST', body: payload });
}

export async function setPolicyApprovalStatus(
  auth: CiAuthHeadersConfig,
  docId: string,
  approvalStatus: PolicyApprovalStatus
): Promise<{ policy: PolicyDocument }> {
  return ciFetch(`/policies/${encodeURIComponent(docId)}/status`, auth, {
    method: 'POST',
    body: { approvalStatus },
  });
}

export async function updateCiTenantConfig(
  auth: CiAuthHeadersConfig,
  patch: {
    organizationName?: string;
    industryPresetId?: IndustryPresetId;
    industryDomain?: string;
    reportingLanguage?: SupportedCiLanguage;
    minCohortSize?: number;
    retentionDays?: number;
    terminology?: TenantConfig['terminology'];
    workflowSettings?: TenantConfig['workflowSettings'];
  }
): Promise<{ tenantConfig: TenantConfig }> {
  return ciFetch('/tenant/config', auth, { method: 'POST', body: patch });
}

export async function executeCiBenchmark(
  auth: CiAuthHeadersConfig,
  benchmarkId: string
): Promise<{ run: EvaluationRun }> {
  return ciFetch('/evaluate', auth, { method: 'POST', body: { benchmarkId } });
}

export async function submitEvalHumanReview(
  auth: CiAuthHeadersConfig,
  runId: string,
  status: 'human_verified' | 'human_rejected',
  notes?: string
): Promise<{ run: EvaluationRun }> {
  return ciFetch(`/evaluate/${encodeURIComponent(runId)}/human-review`, auth, {
    method: 'POST',
    body: { status, notes },
  });
}

export async function resetCiWorkspace(auth: CiAuthHeadersConfig): Promise<CiWorkspaceSnapshot> {
  return ciFetch('/workspace/reset', auth, { method: 'POST', body: {} });
}
