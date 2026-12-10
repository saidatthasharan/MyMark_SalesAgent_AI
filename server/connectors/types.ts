import {
  ConnectorConfigRecord,
  ConnectorSyncLog,
  CorrelationResult,
  EvidenceReference,
  InteractionRecord,
} from '../../src/types/ci';

export interface SandboxCaseCreateRequest {
  tenantId: string;
  interactionId: string;
  idempotencyKey: string;
  customerId: string;
  applicationId?: string;
  title: string;
  description: string;
  department: string;
  queue: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  slaHours: number;
  policyRefs: string[];
  evidenceIds: string[];
}

export interface SandboxCaseCreateResponse {
  externalRecordId: string;
  targetSystem: string;
  status: 'completed';
  duplicatePrevented: boolean;
  summary: string;
  createdAt: string;
}

export interface EnterpriseConnector {
  readonly connectorId: string;
  readonly isSandbox: boolean;
  getConfig(tenantId: string): ConnectorConfigRecord;
  healthCheck(tenantId: string): {
    healthy: boolean;
    message: string;
    checkedAt: string;
    log: ConnectorSyncLog;
  };
  correlateInteraction(
    interaction: InteractionRecord,
    transcriptText: string
  ): {
    correlation: CorrelationResult;
    evidenceItems: EvidenceReference[];
    log: ConnectorSyncLog;
  };
}
