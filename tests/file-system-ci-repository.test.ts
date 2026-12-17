import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { TenantWorkspaceRecords } from '../server/repositories/ciRepository';
import { FileSystemCiRepository } from '../server/repositories/fileSystemCiRepository';

const dirs: string[] = [];
function tempDirectory() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'mymark-ci-repo-'));
  dirs.push(directory);
  return directory;
}
function workspace(name: string): TenantWorkspaceRecords {
  return {
    config: { organizationName: name } as TenantWorkspaceRecords['config'],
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
afterEach(() => { for (const directory of dirs.splice(0)) fs.rmSync(directory, { recursive: true, force: true }); });

describe('FileSystemCiRepository durable lifecycle', () => {
  it('recovers workspace after constructing a fresh repository instance', () => {
    const directory = tempDirectory();
    const firstProcess = new FileSystemCiRepository(directory);
    firstProcess.setTenantRecords('tenant-alpha', workspace('Tenant Alpha'));
    const records = firstProcess.getTenantRecords('tenant-alpha')!;
    records.interactions.set('interaction-1', { interactionId: 'interaction-1', duplicateAttemptsBlocked: 0 } as TenantWorkspaceRecords['interactions'] extends Map<string, infer V> ? V : never);
    records.idempotencyIndex.set('idem-1', 'interaction-1');
    records.auditLogs.push({ auditId: 'audit-1' } as TenantWorkspaceRecords['auditLogs'][number]);

    const restartedProcess = new FileSystemCiRepository(directory);
    const restored = restartedProcess.getTenantRecords('tenant-alpha');
    expect(restored).toBeDefined();
    expect(restored?.config.organizationName).toBe('Tenant Alpha');
    expect(restored?.interactions.get('interaction-1')?.interactionId).toBe('interaction-1');
    expect(restored?.idempotencyIndex.get('idem-1')).toBe('interaction-1');
    expect(restored?.auditLogs).toHaveLength(1);
  });

  it('isolates tenant snapshots and deletes only the requested tenant', () => {
    const directory = tempDirectory();
    const repository = new FileSystemCiRepository(directory);
    repository.setTenantRecords('tenant-alpha', workspace('Alpha'));
    repository.setTenantRecords('tenant-beta', workspace('Beta'));

    const restarted = new FileSystemCiRepository(directory);
    expect(restarted.getTenantRecords('tenant-alpha')?.config.organizationName).toBe('Alpha');
    expect(restarted.getTenantRecords('tenant-beta')?.config.organizationName).toBe('Beta');
    restarted.deleteTenant('tenant-alpha');
    expect(restarted.hasTenant('tenant-alpha')).toBe(false);
    expect(restarted.hasTenant('tenant-beta')).toBe(true);
    expect(new FileSystemCiRepository(directory).getTenantRecords('tenant-beta')?.config.organizationName).toBe('Beta');
  });

  it('persists nested object and array mutations through the tracked workspace', () => {
    const directory = tempDirectory();
    const repository = new FileSystemCiRepository(directory);
    repository.setTenantRecords('tenant-gamma', workspace('Tenant Gamma'));
    const current = repository.getTenantRecords('tenant-gamma')!;
    current.auditLogs.push({ auditId: 'audit-2' } as TenantWorkspaceRecords['auditLogs'][number]);
    current.config.organizationName = 'Tenant Gamma Updated';

    const restarted = new FileSystemCiRepository(directory).getTenantRecords('tenant-gamma');
    expect(restarted?.auditLogs.map((entry) => entry.auditId)).toEqual(['audit-2']);
    expect(restarted?.config.organizationName).toBe('Tenant Gamma Updated');
  });
});
