import { describe, expect, it } from 'vitest';
import {
  deserializeTenantWorkspaceRecords,
  serializeTenantWorkspaceRecords,
} from '../server/repositories/tenantRecordsSerialization';
import { TenantWorkspaceRecords } from '../server/repositories/ciRepository';

function emptyRecords(): TenantWorkspaceRecords {
  return {
    config: {} as TenantWorkspaceRecords['config'],
    interactions: new Map(),
    idempotencyIndex: new Map(),
    analyses: new Map(),
    actions: new Map(),
    handoffs: new Map(),
    policies: [],
    auditLogs: [],
    evalRuns: [],
  };
}

describe('tenant workspace serialization', () => {
  it('round-trips Map collections and arrays through a versioned envelope', () => {
    const records = emptyRecords();
    records.idempotencyIndex.set('idem-key', 'interaction-1');
    records.interactions.set('interaction-1', { interactionId: 'interaction-1' } as TenantWorkspaceRecords['interactions'] extends Map<string, infer V> ? V : never);
    records.actions.set('action-1', { actionId: 'action-1' } as TenantWorkspaceRecords['actions'] extends Map<string, infer V> ? V : never);

    const serialized = serializeTenantWorkspaceRecords('tenant-a', records, '2026-12-17T00:00:00.000Z');
    const restored = deserializeTenantWorkspaceRecords('tenant-a', JSON.parse(JSON.stringify(serialized)));

    expect(restored.interactions.get('interaction-1')?.interactionId).toBe('interaction-1');
    expect(restored.idempotencyIndex.get('idem-key')).toBe('interaction-1');
    expect(restored.actions.get('action-1')?.actionId).toBe('action-1');
    expect(restored.handoffs).toBeInstanceOf(Map);
    expect(restored.analyses).toBeInstanceOf(Map);
  });

  it('rejects an envelope loaded under a different tenant key', () => {
    const envelope = serializeTenantWorkspaceRecords('tenant-a', emptyRecords());
    expect(() => deserializeTenantWorkspaceRecords('tenant-b', envelope)).toThrow(/tenant ID does not match/i);
  });

  it('rejects unsupported schema versions', () => {
    const envelope = serializeTenantWorkspaceRecords('tenant-a', emptyRecords());
    expect(() => deserializeTenantWorkspaceRecords('tenant-a', { ...envelope, schemaVersion: 99 } as never)).toThrow(/schema version/i);
  });
});
