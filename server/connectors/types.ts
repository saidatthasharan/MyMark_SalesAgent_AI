import {
  ConnectorConfigRecord,
  ConnectorConfigSummary,
  ConnectorSyncLog,
  CorrelationResult,
  CustomerIdentityClaim,
  ErpOperationalRecord,
  EvidenceReference,
  InteractionRecord,
} from '../../src/types/ci';

export interface SandboxCaseInput {
  idempotencyKey: string;
  customerId?: string;
  subject: string;
  summary: string;
  assignedDepartment: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  evidenceIds: string[];
  policyDocIds: string[];
}

export interface SandboxActionExecutionResult {
  externalReferenceId: string;
  targetSystem: string;
  isSandbox: boolean;
  executedAt: string;
  summary: string;
  idempotentReplay: boolean;
}

export interface CrmConnector {
  readonly connectorId: string;
  readonly name: string;
  readonly isSandbox: boolean;
  correlateIdentity(claims: CustomerIdentityClaim): CorrelationResult;
  createSandboxCase(input: SandboxCaseInput): SandboxActionExecutionResult;
  getAllConnectorConfigs(): ConnectorConfigSummary[];
}

export interface ErpConnector {
  readonly connectorId: string;
  readonly name: string;
  readonly isSandbox: boolean;
  getOperationalRecordsByCustomer(customerId: string): ErpOperationalRecord[];
  getOperationalRecordById(recordId: string): ErpOperationalRecord | null;
}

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
