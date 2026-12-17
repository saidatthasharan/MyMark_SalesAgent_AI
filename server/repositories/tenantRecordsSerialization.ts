import { TenantWorkspaceRecords } from './ciRepository';

export const TENANT_RECORDS_SCHEMA_VERSION = 1 as const;

export interface SerializedTenantWorkspaceRecords {
  schemaVersion: typeof TENANT_RECORDS_SCHEMA_VERSION;
  tenantId: string;
  updatedAt: string;
  config: TenantWorkspaceRecords['config'];
  interactions: Array<[string, TenantWorkspaceRecords['interactions'] extends Map<string, infer V> ? V : never]>;
  idempotencyIndex: Array<[string, string]>;
  analyses: Array<[string, TenantWorkspaceRecords['analyses'] extends Map<string, infer V> ? V : never]>;
  actions: Array<[string, TenantWorkspaceRecords['actions'] extends Map<string, infer V> ? V : never]>;
  handoffs: Array<[string, TenantWorkspaceRecords['handoffs'] extends Map<string, infer V> ? V : never]>;
  policies: TenantWorkspaceRecords['policies'];
  auditLogs: TenantWorkspaceRecords['auditLogs'];
  evalRuns: TenantWorkspaceRecords['evalRuns'];
}

/**
 * Convert mutable tenant workspace records into a JSON-safe, versioned envelope.
 * This is serialization only; callers must explicitly commit the resulting
 * envelope to their selected durable backend.
 */
export function serializeTenantWorkspaceRecords(
  tenantId: string,
  records: TenantWorkspaceRecords,
  updatedAt = new Date().toISOString()
): SerializedTenantWorkspaceRecords {
  if (!tenantId.trim()) throw new Error('tenantId must be a non-empty string');
  return {
    schemaVersion: TENANT_RECORDS_SCHEMA_VERSION,
    tenantId,
    updatedAt,
    config: records.config,
    interactions: Array.from(records.interactions.entries()),
    idempotencyIndex: Array.from(records.idempotencyIndex.entries()),
    analyses: Array.from(records.analyses.entries()),
    actions: Array.from(records.actions.entries()),
    handoffs: Array.from(records.handoffs.entries()),
    policies: records.policies,
    auditLogs: records.auditLogs,
    evalRuns: records.evalRuns,
  };
}

/**
 * Rebuild Map collections from the serialized envelope. Reject unknown versions
 * and tenant mismatches instead of silently loading data under another tenant.
 */
export function deserializeTenantWorkspaceRecords(
  expectedTenantId: string,
  envelope: SerializedTenantWorkspaceRecords
): TenantWorkspaceRecords {
  if (!expectedTenantId.trim()) throw new Error('expectedTenantId must be a non-empty string');
  if (!envelope || envelope.schemaVersion !== TENANT_RECORDS_SCHEMA_VERSION) {
    throw new Error('Unsupported tenant workspace schema version');
  }
  if (envelope.tenantId !== expectedTenantId) {
    throw new Error('Serialized tenant ID does not match requested tenant');
  }
  const mapFromEntries = <K, V>(entries: Array<[K, V]>, name: string): Map<K, V> => {
    if (!Array.isArray(entries)) throw new Error(`Invalid serialized collection: ${name}`);
    return new Map(entries);
  };
  if (!envelope.config || !Array.isArray(envelope.policies) ||
      !Array.isArray(envelope.auditLogs) || !Array.isArray(envelope.evalRuns)) {
    throw new Error('Invalid serialized tenant workspace envelope');
  }
  return {
    config: envelope.config,
    interactions: mapFromEntries(envelope.interactions, 'interactions'),
    idempotencyIndex: mapFromEntries(envelope.idempotencyIndex, 'idempotencyIndex'),
    analyses: mapFromEntries(envelope.analyses, 'analyses'),
    actions: mapFromEntries(envelope.actions, 'actions'),
    handoffs: mapFromEntries(envelope.handoffs, 'handoffs'),
    policies: envelope.policies,
    auditLogs: envelope.auditLogs,
    evalRuns: envelope.evalRuns,
  };
}
