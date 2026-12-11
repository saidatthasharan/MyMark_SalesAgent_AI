// ============================================================================
// MyMark Conversation Intelligence — MyMark ResolveIQ Integration Boundary
// Owns evidence-backed issue handoff from Conversation Intelligence into
// MyMark ResolveIQ. Does NOT duplicate ResolveIQ ticket lifecycle management.
// ============================================================================

import crypto from 'crypto';
import { UrgencyLevel } from '../../src/types/ci';

export interface ResolveIqCreateIssueInput {
  tenantId: string;
  interactionId: string;
  idempotencyKey: string;
  customerId?: string;
  title: string;
  summary: string;
  category: string;
  assignedQueue: string;
  priority: UrgencyLevel;
  slaTargetHours?: number;
  evidenceIds: string[];
  policyDocIds: string[];
  approvedBy: string;
}

export interface ResolveIqIssueStub {
  externalReferenceId: string;
  tenantId: string;
  interactionId: string;
  destinationSystem: 'MyMark ResolveIQ (Sandbox)' | 'MyMark ResolveIQ';
  status: 'sandbox_delivered' | 'acknowledged' | 'in_progress' | 'resolved';
  priority: UrgencyLevel;
  slaTargetHours?: number;
  assignedQueue: string;
  evidenceIds: string[];
  policyDocIds: string[];
  isSandbox: boolean;
  createdAt: string;
  updatedAt: string;
  resolutionNote?: string;
  summary: string;
  idempotentReplay: boolean;
}

export interface MyMarkResolveIqAdapter {
  readonly isSandbox: boolean;
  readonly systemLabel: 'MyMark ResolveIQ (Sandbox)' | 'MyMark ResolveIQ';
  createIssue(input: ResolveIqCreateIssueInput): ResolveIqIssueStub;
  getIssueStatus(tenantId: string, externalReferenceId: string): ResolveIqIssueStub | null;
  getIssueReference(tenantId: string, interactionId: string): ResolveIqIssueStub | null;
  addSupportingEvidence(
    tenantId: string,
    externalReferenceId: string,
    evidenceIds: string[]
  ): ResolveIqIssueStub | null;
  submitPriorityAndSla(
    tenantId: string,
    externalReferenceId: string,
    priority: UrgencyLevel,
    slaTargetHours: number
  ): ResolveIqIssueStub | null;
  receiveResolutionUpdate(
    tenantId: string,
    externalReferenceId: string,
    status: 'acknowledged' | 'in_progress' | 'resolved',
    note: string
  ): ResolveIqIssueStub | null;
}

/**
 * Sandbox MyMark ResolveIQ Adapter.
 * Generates traceable `SBX-RIQ-*` handoff references and stores lightweight
 * sync stubs (never pretending to be a live ResolveIQ production deployment).
 */
export class SandboxMyMarkResolveIqAdapter implements MyMarkResolveIqAdapter {
  readonly isSandbox = true;
  readonly systemLabel = 'MyMark ResolveIQ (Sandbox)' as const;
  private issuesByRef = new Map<string, ResolveIqIssueStub>();
  private refByIdempotency = new Map<string, string>();
  private refByInteraction = new Map<string, string>();

  createIssue(input: ResolveIqCreateIssueInput): ResolveIqIssueStub {
    const idemKey = `${input.tenantId}:${input.idempotencyKey}`;
    const existingRef = this.refByIdempotency.get(idemKey);
    if (existingRef && this.issuesByRef.has(existingRef)) {
      const existing = this.issuesByRef.get(existingRef)!;
      return { ...existing, idempotentReplay: true };
    }

    const externalReferenceId = `SBX-RIQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    const stub: ResolveIqIssueStub = {
      externalReferenceId,
      tenantId: input.tenantId,
      interactionId: input.interactionId,
      destinationSystem: 'MyMark ResolveIQ (Sandbox)',
      status: 'sandbox_delivered',
      priority: input.priority,
      slaTargetHours: input.slaTargetHours,
      assignedQueue: input.assignedQueue,
      evidenceIds: [...input.evidenceIds],
      policyDocIds: [...input.policyDocIds],
      isSandbox: true,
      createdAt: now,
      updatedAt: now,
      summary: `Handoff issue ${externalReferenceId} created in MyMark ResolveIQ (Sandbox) for queue "${input.assignedQueue}" (Priority: ${input.priority.toUpperCase()}${input.slaTargetHours ? `, SLA: ${input.slaTargetHours}h` : ''}) with ${input.evidenceIds.length} verified evidence references. Live ResolveIQ requires API configuration.`,
      idempotentReplay: false,
    };

    this.issuesByRef.set(externalReferenceId, stub);
    this.refByIdempotency.set(idemKey, externalReferenceId);
    this.refByInteraction.set(`${input.tenantId}:${input.interactionId}`, externalReferenceId);
    return stub;
  }

  getIssueStatus(tenantId: string, externalReferenceId: string): ResolveIqIssueStub | null {
    const stub = this.issuesByRef.get(externalReferenceId);
    if (!stub || stub.tenantId !== tenantId) return null;
    return stub;
  }

  getIssueReference(tenantId: string, interactionId: string): ResolveIqIssueStub | null {
    const ref = this.refByInteraction.get(`${tenantId}:${interactionId}`);
    if (!ref) return null;
    return this.issuesByRef.get(ref) ?? null;
  }

  addSupportingEvidence(
    tenantId: string,
    externalReferenceId: string,
    evidenceIds: string[]
  ): ResolveIqIssueStub | null {
    const stub = this.getIssueStatus(tenantId, externalReferenceId);
    if (!stub) return null;
    stub.evidenceIds = Array.from(new Set([...stub.evidenceIds, ...evidenceIds]));
    stub.updatedAt = new Date().toISOString();
    return stub;
  }

  submitPriorityAndSla(
    tenantId: string,
    externalReferenceId: string,
    priority: UrgencyLevel,
    slaTargetHours: number
  ): ResolveIqIssueStub | null {
    const stub = this.getIssueStatus(tenantId, externalReferenceId);
    if (!stub) return null;
    stub.priority = priority;
    stub.slaTargetHours = slaTargetHours;
    stub.updatedAt = new Date().toISOString();
    return stub;
  }

  receiveResolutionUpdate(
    tenantId: string,
    externalReferenceId: string,
    status: 'acknowledged' | 'in_progress' | 'resolved',
    note: string
  ): ResolveIqIssueStub | null {
    const stub = this.getIssueStatus(tenantId, externalReferenceId);
    if (!stub) return null;
    stub.status = status;
    stub.resolutionNote = note;
    stub.updatedAt = new Date().toISOString();
    return stub;
  }

  resetSandbox(): void {
    this.issuesByRef.clear();
    this.refByIdempotency.clear();
    this.refByInteraction.clear();
  }
}

export const myMarkResolveIqAdapter = new SandboxMyMarkResolveIqAdapter();
