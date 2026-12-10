import {
  ActionExecutionRecord,
  CiAuditLog,
  ConnectorConfigRecord,
  ConnectorSyncLog,
  CustomerPulseReport,
  InteractionBundle,
  PolicyApprovalStatus,
  PolicyDocument,
  PostInteractionEvalBenchmark,
  PostInteractionEvalRun,
  SandboxCrmRecord,
  SandboxErpRecord,
  TenantConfig,
  TenantRole,
} from '../types/ci';
import { auth } from './firebase';

export interface CiWorkspaceResponse {
  actor: {
    uid: string;
    email: string;
    tenantId: string;
    role: TenantRole;
    isSandboxPreview: boolean;
  };
  tenantConfig: TenantConfig;
  interactions: InteractionBundle[];
  policies: PolicyDocument[];
  connectors: ConnectorConfigRecord[];
  sandboxCrmRecords: SandboxCrmRecord[];
  sandboxErpRecords: SandboxErpRecord[];
  connectorSyncLogs: ConnectorSyncLog[];
  customerPulse: CustomerPulseReport;
  evalBenchmarks: PostInteractionEvalBenchmark[];
  evalRuns: PostInteractionEvalRun[];
  auditLogs: CiAuditLog[];
}

export class CiApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function buildAuthHeaders(sandboxPreview: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const currentUser = auth?.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    headers['Authorization'] = `Bearer ${token}`;
  } else if (sandboxPreview) {
    headers['X-MyMark-Sandbox-Preview'] = 'true';
  }

  return headers;
}

async function ciFetch<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: Record<string, unknown>;
    sandboxPreview: boolean;
  }
): Promise<T> {
  const headers = await buildAuthHeaders(options.sandboxPreview);
  const res = await fetch(`/api/ci${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new CiApiError(
      String(data.error || `Request failed (${res.status})`),
      res.status,
      String(data.code || 'API_ERROR')
    );
  }
  return data as T;
}

export const ciApiClient = {
  getWorkspace(sandboxPreview: boolean) {
    return ciFetch<CiWorkspaceResponse>('/workspace', { method: 'GET', sandboxPreview });
  },

  runTeluguDemoScenario(sandboxPreview: boolean, preferLiveGemini = false) {
    return ciFetch<{ bundle: InteractionBundle; wasDuplicate: boolean }>(
      '/demo/telugu-support-scenario',
      {
        method: 'POST',
        body: { preferLiveGemini },
        sandboxPreview,
      }
    );
  },

  ingestInteraction(
    sandboxPreview: boolean,
    payload: {
      externalRef: string;
      sourceProvider: string;
      sourceChannel: string;
      businessDomain?: string;
      customerRef: string;
      customerName?: string;
      verifiedIdentifiers?: Record<string, string>;
      agentType?: string;
      rawTranscriptText?: string;
      mediaStorageRef?: string;
      consentMetadata?: {
        recordingNoticeProvided: boolean;
        consentStatus: 'captured' | 'not_supplied' | 'declined';
      };
      autoAnalyze?: boolean;
      preferLiveGemini?: boolean;
    }
  ) {
    return ciFetch<{ wasDuplicate: boolean; bundle: InteractionBundle }>(
      '/interactions/ingest',
      {
        method: 'POST',
        body: payload as Record<string, unknown>,
        sandboxPreview,
      }
    );
  },

  analyzeInteraction(sandboxPreview: boolean, interactionId: string, preferLiveGemini = false) {
    return ciFetch<{ bundle: InteractionBundle }>(
      `/interactions/${encodeURIComponent(interactionId)}/analyze`,
      {
        method: 'POST',
        body: { preferLiveGemini },
        sandboxPreview,
      }
    );
  },

  approveAction(sandboxPreview: boolean, actionId: string) {
    return ciFetch<{ bundle: InteractionBundle }>(
      `/actions/${encodeURIComponent(actionId)}/approve`,
      { method: 'POST', body: {}, sandboxPreview }
    );
  },

  rejectAction(sandboxPreview: boolean, actionId: string, reason: string) {
    return ciFetch<{ bundle: InteractionBundle }>(
      `/actions/${encodeURIComponent(actionId)}/reject`,
      { method: 'POST', body: { reason }, sandboxPreview }
    );
  },

  executeAction(
    sandboxPreview: boolean,
    actionId: string,
    overrideBody?: Record<string, unknown>
  ) {
    return ciFetch<{ bundle: InteractionBundle; executionRecord: ActionExecutionRecord }>(
      `/actions/${encodeURIComponent(actionId)}/execute`,
      { method: 'POST', body: overrideBody || {}, sandboxPreview }
    );
  },

  addPolicy(
    sandboxPreview: boolean,
    payload: {
      docId: string;
      title: string;
      category: string;
      department: string;
      version: string;
      precedenceLevel: string;
      approvalStatus: PolicyApprovalStatus;
      clauseHeading: string;
      clauseBody: string;
      slaHours?: number;
    }
  ) {
    return ciFetch<{ policy: PolicyDocument }>('/policies', {
      method: 'POST',
      body: payload as Record<string, unknown>,
      sandboxPreview,
    });
  },

  updatePolicyStatus(
    sandboxPreview: boolean,
    docId: string,
    approvalStatus: PolicyApprovalStatus
  ) {
    return ciFetch<{ policy: PolicyDocument }>(
      `/policies/${encodeURIComponent(docId)}/status`,
      { method: 'POST', body: { approvalStatus }, sandboxPreview }
    );
  },

  checkConnectorHealth(sandboxPreview: boolean, connectorId: string) {
    return ciFetch<{ healthy: boolean; message: string; checkedAt: string }>(
      `/connectors/${encodeURIComponent(connectorId)}/health`,
      { method: 'POST', body: {}, sandboxPreview }
    );
  },

  runEvaluationBenchmark(sandboxPreview: boolean, benchmarkId: string) {
    return ciFetch<{ run: PostInteractionEvalRun }>('/evaluate', {
      method: 'POST',
      body: { benchmarkId },
      sandboxPreview,
    });
  },

  updateTenantConfig(
    sandboxPreview: boolean,
    payload: { minCohortSize?: number; retentionDays?: number }
  ) {
    return ciFetch<{ tenantConfig: TenantConfig }>('/tenant/config', {
      method: 'POST',
      body: payload as Record<string, unknown>,
      sandboxPreview,
    });
  },
};
