import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { InMemoryCiRepository, type CiRepository, type TenantWorkspaceRecords } from './ciRepository';
import { deserializeTenantWorkspace, serializeTenantWorkspace } from './tenantWorkspaceSerialization';

/**
 * Local durable adapter for development and restart-recovery verification.
 * Writes each tenant snapshot atomically. This is not a multi-process database:
 * use a transactional database adapter for production deployments.
 */
export class FileSystemCiRepository implements CiRepository {
  private readonly cache = new Map<string, TenantWorkspaceRecords>();
  private readonly proxyCache = new WeakMap<object, object>();

  constructor(private readonly directory = process.env.CI_WORKSPACE_DIR || path.resolve(process.cwd(), '.data/ci-workspaces')) {
    fs.mkdirSync(directory, { recursive: true });
  }

  getStorageStatus() {
    return {
      storageMode: 'filesystem_durable' as const,
      persistenceBackedByProductionDb: false,
      disclosure: 'Tenant workspaces are persisted as atomic local JSON snapshots. This adapter supports local development and restart-recovery verification; it is not a multi-process production database.',
      repositoryInterface: 'server/repositories/ciRepository.ts#CiRepository',
      recommendedProductionTargets: ['PostgreSQL (Cloud SQL / Drizzle ORM) — tenant-scoped relational tables', 'Firebase Firestore — tenant-scoped collections with strict security rules'],
    };
  }

  private fileFor(tenantId: string): string {
    // Hash tenant IDs so untrusted values cannot escape the workspace directory.
    return path.join(this.directory, `${crypto.createHash('sha256').update(tenantId).digest('hex')}.json`);
  }

  hasTenant(tenantId: string): boolean {
    return this.cache.has(tenantId) || fs.existsSync(this.fileFor(tenantId));
  }

  getTenantRecords(tenantId: string): TenantWorkspaceRecords | undefined {
    const cached = this.cache.get(tenantId);
    if (cached) return cached;
    const file = this.fileFor(tenantId);
    if (!fs.existsSync(file)) return undefined;
    const restored = deserializeTenantWorkspace(tenantId, fs.readFileSync(file, 'utf8'));
    const tracked = this.track(tenantId, restored);
    this.cache.set(tenantId, tracked);
    return tracked;
  }

  setTenantRecords(tenantId: string, records: TenantWorkspaceRecords): void {
    const tracked = this.track(tenantId, records);
    this.cache.set(tenantId, tracked);
    this.persist(tenantId, tracked);
  }

  deleteTenant(tenantId: string): void {
    this.cache.delete(tenantId);
    const file = this.fileFor(tenantId);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }

  clearAll(): void {
    this.cache.clear();
    for (const entry of fs.readdirSync(this.directory, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.json')) fs.unlinkSync(path.join(this.directory, entry.name));
    }
  }

  private persist(tenantId: string, records: TenantWorkspaceRecords): void {
    const file = this.fileFor(tenantId);
    const temp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(temp, serializeTenantWorkspace(tenantId, records), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(temp, file);
  }

  private track<T extends object>(tenantId: string, value: T): T {
    const cached = this.proxyCache.get(value);
    if (cached) return cached as T;
    const repository = this;
    const proxy = new Proxy(value, {
      get(target, property, receiver) {
        if (target instanceof Map) {
          if (property === 'size') return target.size;
          if (property === 'get') return (key: unknown) => repository.trackValue(tenantId, target.get(key));
          if (property === 'has') return target.has.bind(target);
          if (property === 'set') return (key: unknown, item: unknown) => { target.set(key as never, item as never); repository.persist(tenantId, repository.cache.get(tenantId)!); return receiver; };
          if (property === 'delete') return (key: unknown) => { const changed = target.delete(key); if (changed) repository.persist(tenantId, repository.cache.get(tenantId)!); return changed; };
          if (property === 'clear') return () => { if (target.size) { target.clear(); repository.persist(tenantId, repository.cache.get(tenantId)!); } };
          if (property === 'entries' || property === Symbol.iterator) return function* () { for (const [key, item] of target.entries()) yield [key, repository.trackValue(tenantId, item)] as [unknown, unknown]; };
          if (property === 'values') return function* () { for (const item of target.values()) yield repository.trackValue(tenantId, item); };
          if (property === 'keys') return target.keys.bind(target);
          if (property === 'forEach') return (callback: (item: unknown, key: unknown, map: unknown) => void, thisArg?: unknown) => target.forEach((item, key) => callback.call(thisArg, repository.trackValue(tenantId, item), key, receiver));
        }
        // Wrap nested maps, arrays, and plain objects so mutations at any depth persist.
        return repository.trackValue(tenantId, Reflect.get(target, property, receiver));
      },
      set(target, property, item, receiver) {
        const changed = Reflect.set(target, property, item, receiver);
        if (changed) repository.persist(tenantId, repository.cache.get(tenantId)!);
        return changed;
      },
      deleteProperty(target, property) {
        const changed = Reflect.deleteProperty(target, property);
        if (changed) repository.persist(tenantId, repository.cache.get(tenantId)!);
        return changed;
      },
    });
    this.proxyCache.set(value, proxy);
    return proxy;
  }

  private trackValue<T>(tenantId: string, value: T): T {
    return value && typeof value === 'object' ? this.track(tenantId, value as object) as T : value;
  }
}

/** CI remains isolated in-memory; local development defaults to durable snapshots. */
export function createDefaultCiRepository(): CiRepository {
  return process.env.CI ? new InMemoryCiRepository() : new FileSystemCiRepository();
}
