import { describe, expect, it } from 'vitest';
import type { TenantWorkspaceRecords } from '../server/repositories/ciRepository';
import {
  deserializeTenantWorkspace,
  serializeTenantWorkspace,
} from '../server/repositories/tenantWorkspaceSerialization';

function records(): TenantWorkspaceRecords {
  return {
    config: { organizationName: 'Tenant Alpha' } as TenantWorkspaceRecords['config'],
    interactions: new Map([['interaction-a', { interactionId: 'interaction-a' } as TenantWorkspaceRecords['interactions'] extends Map<string, infer V> ? V : never]]),
    idempotencyIndex: new Map([['idem-a', 'interaction-a']]),
    analyses: new Map([['interaction-a', { analysisId: 'analysis-a' } as TenantWorkspaceRecords['analyses'] extends Map<string, infer V> ? V : never]]),
    actions: new Map([['action-a', { actionId: 'action-a' } as TenantWorkspaceRecords['actions'] extends Map<string, infer V> ? V : never]]),
    handoffs: new Map([['handoff-a', { handoffId: 'handoff-a' } as TenantWorkspaceRecords['handoffs'] extends Map<string, infer V> ? V : never]]),
    policies: [{ docId: 'policy-a' } as TenantWorkspaceRecords['policies'][number]],
    auditLogs: [{ auditId: 'audit-a' } as TenantWorkspaceRecords['auditLogs'][number]],
    evalRuns: [{ runId: 'eval-a' } as TenantWorkspaceRecords['evalRuns'][number]],
  };
}

describe('tenant workspace serialization', () => {
  it('round-trips Map keys and each tenant record collection into fresh Maps', () => {
    const original = records();
    const encoded = serializeTenantWorkspace('tenant-alpha', original, '2026-12-17T00:00:00.000Z');
    const restored = deserializeTenantWorkspace('tenant-alpha', encoded);

    expect(restored.config).toEqual(original.config);
    expect(restored.interactions).toEqual(original.interactions);
    expect(restored.idempotencyIndex).toEqual(original.idempotencyIndex);
    expect(restored.analyses).toEqual(original.analyses);
    expect(restored.actions).toEqual(original.actions);
    expect(restored.handoffs).toEqual(original.handoffs);
    expect(restored.policies).toEqual(original.policies);
    expect(restored.auditLogs).toEqual(original.auditLogs);
    expect(restored.evalRuns).toEqual(original.evalRuns);
    expect(restored.interactions).not.toBe(original.interactions);
  });

  it('rejects attempts to deserialize a tenant payload under another tenant ID', () => {
    const encoded = serializeTenantWorkspace('tenant-alpha', records());
    expect(() => deserializeTenantWorkspace('tenant-beta', encoded)).toThrow(/tenantId mismatch/i);
  });

  it('rejects malformed JSON, unsupported schema versions, and invalid record shapes', () => {
    expect(() => deserializeTenantWorkspace('tenant-alpha', '{')).toThrow(/valid JSON/i);
    const encoded = serializeTenantWorkspace('tenant-alpha', records());
    const unsupported = JSON.parse(encoded);
    unsupported.schemaVersion = 99;
    expect(() => deserializeTenantWorkspace('tenant-alpha', JSON.stringify(unsupported))).toThrow(/unsupported.*schema/i);
    const malformed = JSON.parse(encoded);
    malformed.records.interactions = 'not-a-map';
    expect(() => deserializeTenantWorkspace('tenant-alpha', JSON.stringify(malformed))).toThrow(/invalid shape/i);
  });
});
