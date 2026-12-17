# Phase 1 Persistence Design — Tenant Workspace State

**Status:** Proposed design (implementation and runtime verification pending)  
**Issue:** #2 — Durable tenant-scoped state and Firebase Emulator verification

## Context

The current `CiRepository` interface exposes mutable `TenantWorkspaceRecords` objects. `ConversationIntelligenceStore` retrieves a tenant bucket and mutates nested Maps, arrays, and objects in place across many domain operations. A persistence adapter that only writes inside `setTenantRecords` would therefore miss most updates after the bucket is first created.

The current `InMemoryCiRepository` accurately reports that data resets at process restart. This behavior must remain explicit until a durable adapter is actually configured and verified.

## Goals

- Preserve the existing store interface and legacy call signatures while introducing durability safely.
- Maintain strict tenant-key isolation for all reads, writes, deletion, and recovery.
- Define restart consistency and failure semantics before selecting an adapter.
- Keep sandbox/demo storage clearly distinguished from production-ready persistence.
- Add reproducible automated tests for isolation, restart recovery, and idempotency.

## Proposed implementation sequence

### 1. Persistence boundary

Refactor store mutation paths to use an explicit repository mutation/commit boundary (for example, `updateTenantRecords(tenantId, updater)` or a store-level `persistTenant(tenantId)`). Do not rely on implicit writes triggered by object mutation. Audit every mutation of the tenant bucket, including Maps, arrays, nested records, config changes, audit entries, evaluations, handoffs, and action state transitions.

### 2. Serialization contract

Define a versioned serialized tenant envelope:

- `schemaVersion`
- `tenantId`
- `updatedAt`
- `config`
- arrays representing each Map collection, preserving key/value pairs
- policy, audit log, and evaluation arrays

Deserialization must validate the envelope and rebuild Maps. Reject malformed payloads and mismatched tenant IDs; do not silently load one tenant's records under another tenant key. Provide explicit migration functions by schema version.

### 3. Durable adapter

Implement a storage adapter only after the mutation boundary and serialization tests exist. A local file-backed adapter may support development/test restart verification, but must not be represented as production multi-instance persistence. Production adapter selection (PostgreSQL or Firestore) requires operational decisions for transactions, concurrency, backup/restore, access control, and deployment configuration.

For file-backed development storage:
- Keep the storage root configurable and outside source-controlled paths.
- Use tenant-derived safe filenames (not raw user-controlled path segments).
- Write atomically via temporary file + rename.
- Handle write failures as surfaced errors; avoid reporting successful durability if a commit failed.
- Document single-process limitations and avoid claiming multi-process consistency.

### 4. Tenant isolation and authorization

The repository layer must scope each operation to the supplied tenant ID. Authentication/authorization remains enforced at the API/store boundary; persistence is not a substitute for principal checks. Test same-tenant access, cross-tenant denial, role permissions, and tenant deletion semantics. Ensure test setup/teardown cannot accidentally clear unrelated tenant state.

### 5. Verification

Add tests for:
- Serialization round-trip of every record collection and Map key.
- Restart recovery using two repository/store instances against the same test storage root.
- Tenant A records cannot be read, overwritten, or deleted through Tenant B operations.
- Idempotency index and interaction state remain coherent after restart.
- Atomic write and malformed-file failure behavior.
- Existing suite parity and CI workflow green.

Firebase Emulator Auth + Firestore Rules tests are a separate verification layer. Add them once Firestore is selected as an implementation target and dependencies/configuration can be committed with a reproducible lockfile. Static rules lint alone is not runtime emulator verification.

## Acceptance gates

- [ ] All tenant bucket mutations cross a documented persistence boundary.
- [ ] Versioned serialization/deserialization round-trip tests pass.
- [ ] Restart durability test passes using fresh instances.
- [ ] Cross-tenant isolation tests pass.
- [ ] Failure semantics are exercised and documented.
- [ ] Existing typecheck, unit/regression suite, rules lint, and production build pass.
- [ ] Storage status reports the adapter actually in use, with no inflated production-readiness claims.
- [ ] Firebase Emulator tests are included in CI if Firestore is adopted.

## Explicit non-goals for this slice

Live CRM/ResolveIQ connectivity, multilingual provider credential setup, hosted UAT, and production database provisioning are not implied by this design or by passing local persistence tests.
