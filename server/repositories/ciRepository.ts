// ============================================================================
// MyMark Conversation Intelligence — Repository & Persistence Abstraction
// Separates domain/business logic from storage so the current in-memory sandbox
// store can be swapped cleanly for PostgreSQL or Firestore in production.
// ============================================================================

import {
  AuditLogEntry,
  CompletedInteraction,
  EvaluationRun,
  ExternalHandoffRecord,
  InteractionAnalysis,
  PolicyDocument,
  ProposedAction,
  StorageStatusSummary,
  TenantConfig,
} from '../../src/types/ci';

export interface TenantWorkspaceRecords {
  config: TenantConfig;
  interactions: Map<string, CompletedInteraction>;
  idempotencyIndex: Map<string, string>;
  analyses: Map<string, InteractionAnalysis>;
  actions: Map<string, ProposedAction>;
  handoffs: Map<string, ExternalHandoffRecord>;
  policies: PolicyDocument[];
  auditLogs: AuditLogEntry[];
  evalRuns: EvaluationRun[];
}

export interface CiRepository {
  getStorageStatus(): StorageStatusSummary;
  hasTenant(tenantId: string): boolean;
  getTenantRecords(tenantId: string): TenantWorkspaceRecords | undefined;
  setTenantRecords(tenantId: string, records: TenantWorkspaceRecords): void;
  deleteTenant(tenantId: string): void;
  clearAll(): void;
}

/**
 * In-Memory Sandbox Repository.
 * Honestly discloses that data resets on server restart and documents
 * the exact PostgreSQL / Firestore migration path in INTEGRATION_CONTRACTS.md.
 */
export class InMemoryCiRepository implements CiRepository {
  private tenants = new Map<string, TenantWorkspaceRecords>();

  getStorageStatus(): StorageStatusSummary {
    return {
      storageMode: 'in_memory_sandbox',
      persistenceBackedByProductionDb: false,
      disclosure:
        'Demo and evaluation state is stored in server memory via CiRepository (InMemoryCiRepository). Records reset on server restart; configure a PostgreSQL or Firestore CiRepository implementation for production persistence.',
      repositoryInterface: 'server/repositories/ciRepository.ts#CiRepository',
      recommendedProductionTargets: [
        'PostgreSQL (Cloud SQL / Drizzle ORM) — tenant-scoped relational tables',
        'Firebase Firestore — tenant-scoped collections with strict security rules',
      ],
    };
  }

  hasTenant(tenantId: string): boolean {
    return this.tenants.has(tenantId);
  }

  getTenantRecords(tenantId: string): TenantWorkspaceRecords | undefined {
    return this.tenants.get(tenantId);
  }

  setTenantRecords(tenantId: string, records: TenantWorkspaceRecords): void {
    this.tenants.set(tenantId, records);
  }

  deleteTenant(tenantId: string): void {
    this.tenants.delete(tenantId);
  }

  clearAll(): void {
    this.tenants.clear();
  }
}
