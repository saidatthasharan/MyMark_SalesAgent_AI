import { TenantWorkspaceRecords } from './ciRepository';

const SCHEMA_VERSION = 1;

type SerializedTenantWorkspace = {
  schemaVersion: number;
  tenantId: string;
  updatedAt: string;
  records: {
    config: TenantWorkspaceRecords['config'];
    interactions: Array<[string, TenantWorkspaceRecords['interactions'] extends Map<string, infer V> ? V : never]>;
    idempotencyIndex: Array<[string, string]>;
    analyses: Array<[string, TenantWorkspaceRecords['analyses'] extends Map<string, infer V> ? V : never]>;
    actions: Array<[string, TenantWorkspaceRecords['actions'] extends Map<string, infer V> ? V : never]>;
    handoffs: Array<[string, TenantWorkspaceRecords['handoffs'] extends Map<string, infer V> ? V : never]>;
    policies: TenantWorkspaceRecords['policies'];
    auditLogs: TenantWorkspaceRecords['auditLogs'];
    evalRuns: TenantWorkspaceRecords['evalRuns'];
  };
};

/**
 * Versioned JSON serialization boundary for a tenant workspace.
 * This helper does not itself persist data or provide database transaction semantics.
 */
export function serializeTenantWorkspace(
  tenantId: string,
  records: TenantWorkspaceRecords,
  updatedAt = new Date().toISOString()
): string {
  if (!tenantId.trim()) throw new Error('tenantId is required');
  const envelope: SerializedTenantWorkspace = {
    schemaVersion: SCHEMA_VERSION,
    tenantId,
    updatedAt,
    records: {
      config: records.config,
      interactions: Array.from(records.interactions.entries()),
      idempotencyIndex: Array.from(records.idempotencyIndex.entries()),
      analyses: Array.from(records.analyses.entries()),
      actions: Array.from(records.actions.entries()),
      handoffs: Array.from(records.handoffs.entries()),
      policies: records.policies,
      auditLogs: records.auditLogs,
      evalRuns: records.evalRuns,
    },
  };
  return JSON.stringify(envelope);
}

export function deserializeTenantWorkspace(
  expectedTenantId: string,
  serialized: string
): TenantWorkspaceRecords {
  if (!expectedTenantId.trim()) throw new Error('expectedTenantId is required');
  let envelope: unknown;
  try {
    envelope = JSON.parse(serialized);
  } catch {
    throw new Error('Tenant workspace payload is not valid JSON');
  }

  if (!envelope || typeof envelope !== 'object') {
    throw new Error('Tenant workspace envelope must be an object');
  }
  const candidate = envelope as Partial<SerializedTenantWorkspace>;
  if (candidate.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`Unsupported tenant workspace schema version: ${String(candidate.schemaVersion)}`);
  }
  if (candidate.tenantId !== expectedTenantId) {
    throw new Error('Tenant workspace tenantId mismatch');
  }
  const records = candidate.records;
  if (!records || typeof records !== 'object') {
    throw new Error('Tenant workspace records are missing');
  }

  const isEntries = (value: unknown): value is Array<[string, unknown]> =>
    Array.isArray(value) &&
    value.every((entry) => Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string');
  if (
    !isEntries(records.interactions) ||
    !isEntries(records.idempotencyIndex) ||
    !isEntries(records.analyses) ||
    !isEntries(records.actions) ||
    !isEntries(records.handoffs) ||
    !Array.isArray(records.policies) ||
    !Array.isArray(records.auditLogs) ||
    !Array.isArray(records.evalRuns) ||
    !records.config
  ) {
    throw new Error('Tenant workspace records have an invalid shape');
  }

  return {
    config: records.config,
    interactions: new Map(records.interactions as SerializedTenantWorkspace['records']['interactions']),
    idempotencyIndex: new Map(records.idempotencyIndex as Array<[string, string]>),
    analyses: new Map(records.analyses as SerializedTenantWorkspace['records']['analyses']),
    actions: new Map(records.actions as SerializedTenantWorkspace['records']['actions']),
    handoffs: new Map(records.handoffs as SerializedTenantWorkspace['records']['handoffs']),
    policies: records.policies,
    auditLogs: records.auditLogs,
    evalRuns: records.evalRuns,
  };
}
