// ============================================================================
// MyMark Conversation Intelligence — Governed Action Execution Engine
// Enforces 4-tier governance, RBAC approval via server/security.ts, hard-blocking
// on Tier 4 Restricted actions, 2-step approve -> execute + optional 1-click UI
// approve-and-execute, idempotency, and clean handoff boundaries into
// MyMark CRM (Sandbox) and MyMark ResolveIQ (Sandbox).
// ============================================================================

import crypto from 'crypto';
import {
  AllowedActionType,
  AuthenticatedPrincipal,
  ExternalHandoffRecord,
  ProposedAction,
  UrgencyLevel,
} from '../src/types/ci';
import { myMarkCrmAdapter } from './connectors/crmAdapter';
import { myMarkResolveIqAdapter } from './connectors/resolveIqAdapter';
import { sandboxCrmErpConnector } from './connectors/sandboxCrmErp';
import { hasTenantPermission } from './security';

const RESTRICTED_ACTION_TYPES = new Set<string>([
  'issue_financial_commitment',
  'approve_credit_or_refund',
  'issue_refund',
  'approve_loan',
]);

export interface ActionExecutionOutcome {
  ok: boolean;
  httpStatus: number;
  message: string;
  action: ProposedAction;
  handoffRecord?: ExternalHandoffRecord;
  executionRecord?: {
    externalRecordId?: string;
    status: 'completed';
    duplicatePrevented: boolean;
    summary: string;
  };
  idempotentReplay?: boolean;
}

export function approveProposedAction(params: {
  action: ProposedAction;
  principal: AuthenticatedPrincipal;
}): ActionExecutionOutcome {
  const { action, principal } = params;

  if (
    action.tier === 'restricted' ||
    action.status === 'blocked_restricted' ||
    RESTRICTED_ACTION_TYPES.has(action.actionType)
  ) {
    action.status = 'blocked_restricted';
    action.approvalState = 'blocked';
    action.handoffStatus = 'blocked';
    return {
      ok: false,
      httpStatus: 403,
      message:
        action.blockedReason ||
        'Restricted Tier 4 action cannot be approved or executed through automated workflows.',
      action,
    };
  }

  if (action.status === 'rejected') {
    return {
      ok: false,
      httpStatus: 409,
      message: 'This action was previously rejected and cannot be approved.',
      action,
    };
  }

  if (action.tier === 'approval_required' && !hasTenantPermission(principal.role, 'approve_actions')) {
    return {
      ok: false,
      httpStatus: 403,
      message: `Role "${principal.role}" does not have permission "approve_actions" for Tier 3 actions.`,
      action,
    };
  }

  const now = new Date().toISOString();
  action.approvedBy = principal.email;
  action.approvedAt = now;
  action.approvalState = 'approved';
  if (action.status === 'proposed') {
    action.status = 'approved';
  }

  return {
    ok: true,
    httpStatus: 200,
    message: `Action ${action.actionId} approved by ${principal.email}. Ready for governed execution.`,
    action,
  };
}

export function executeProposedAction(params: {
  action: ProposedAction;
  principal: AuthenticatedPrincipal;
  requestedActionTypeOverride?: string;
}): ActionExecutionOutcome {
  const { action, principal, requestedActionTypeOverride } = params;

  // Hard-block any Restricted Tier 4 action type (including runtime override probes)
  if (
    action.tier === 'restricted' ||
    action.status === 'blocked_restricted' ||
    RESTRICTED_ACTION_TYPES.has(action.actionType) ||
    (requestedActionTypeOverride && RESTRICTED_ACTION_TYPES.has(requestedActionTypeOverride))
  ) {
    return {
      ok: false,
      httpStatus: 403,
      message:
        action.blockedReason ||
        `Tier 4 Restricted action (${requestedActionTypeOverride || action.actionType}) is hard-blocked and cannot be executed.`,
      action,
    };
  }

  if (action.status === 'rejected') {
    return {
      ok: false,
      httpStatus: 409,
      message: 'Rejected actions cannot be executed.',
      action,
    };
  }

  // Idempotent re-execution returns original external reference cleanly
  if (action.status === 'executed') {
    return {
      ok: true,
      httpStatus: 200,
      message: `Idempotent replay: action ${action.actionId} already executed (${action.externalReferenceId || 'internal'}).`,
      action,
      idempotentReplay: true,
      executionRecord: {
        externalRecordId: action.externalReferenceId,
        status: 'completed',
        duplicatePrevented: true,
        summary: action.executionSummary || 'Duplicate execution prevented.',
      },
    };
  }

  // Tier 3 actions MUST be explicitly approved before execution
  if (action.requiresApproval && action.approvalState !== 'approved' && action.status !== 'approved') {
    return {
      ok: false,
      httpStatus: 400,
      message: `Tier 3 action ${action.actionId} requires explicit human approval before execution.`,
      action,
    };
  }

  const now = new Date().toISOString();

  // Execute MyMark CRM Activity Publication (Sandbox)
  if (action.actionType === 'publish_crm_activity') {
    const payload = action.payloadPreview;
    const pub = myMarkCrmAdapter.publishApprovedActivity({
      tenantId: action.tenantId,
      interactionId: action.interactionId,
      idempotencyKey: action.idempotencyKey,
      customerId: typeof payload.customerId === 'string' ? payload.customerId : undefined,
      accountId: typeof payload.accountId === 'string' ? payload.accountId : undefined,
      activityType:
        payload.activityType === 'commercial_signal' ||
        payload.activityType === 'risk_signal' ||
        payload.activityType === 'follow_up_activity'
          ? payload.activityType
          : 'interaction_summary',
      subject: typeof payload.subject === 'string' ? payload.subject : action.title,
      body: action.description,
      approvedBy: action.approvedBy || principal.email,
      evidenceIds: action.evidenceIds,
      policyDocIds: action.policyDocIds,
    });

    action.status = 'executed';
    action.handoffStatus = pub.isSandbox ? 'sandbox_delivered' : 'live_delivered';
    action.executedAt = pub.publishedAt;
    action.externalReferenceId = pub.externalReferenceId;
    action.executionSummary = pub.summary;

    const handoffRecord: ExternalHandoffRecord = {
      handoffId: `hnd_${crypto.randomBytes(5).toString('hex')}`,
      tenantId: action.tenantId,
      interactionId: action.interactionId,
      actionId: action.actionId,
      destinationSystem: 'MyMark CRM (Sandbox)',
      handoffType: 'crm_activity',
      externalReferenceId: pub.externalReferenceId,
      status: 'sandbox_delivered',
      evidenceIds: [...action.evidenceIds],
      payload: { ...action.payloadPreview, approvedBy: action.approvedBy || principal.email },
      createdAt: pub.publishedAt,
      updatedAt: pub.publishedAt,
      isSandbox: pub.isSandbox,
    };

    return {
      ok: true,
      httpStatus: 200,
      message: pub.summary,
      action,
      handoffRecord,
      idempotentReplay: pub.idempotentReplay,
      executionRecord: {
        externalRecordId: pub.externalReferenceId,
        status: 'completed',
        duplicatePrevented: pub.idempotentReplay,
        summary: pub.summary,
      },
    };
  }

  // Execute MyMark ResolveIQ Issue Handoff (Sandbox)
  if (action.actionType === 'handoff_resolveiq_issue') {
    const payload = action.payloadPreview;
    const priority = (
      ['low', 'medium', 'high', 'urgent'].includes(String(payload.priority))
        ? payload.priority
        : 'high'
    ) as UrgencyLevel;
    const slaHours =
      typeof payload.slaTargetHours === 'number' ? payload.slaTargetHours : undefined;

    const stub = myMarkResolveIqAdapter.createIssue({
      tenantId: action.tenantId,
      interactionId: action.interactionId,
      idempotencyKey: action.idempotencyKey,
      customerId: typeof payload.customerId === 'string' ? payload.customerId : undefined,
      title: action.title,
      summary: action.description,
      category: typeof payload.category === 'string' ? payload.category : 'general_review',
      assignedQueue:
        typeof payload.assignedQueue === 'string'
          ? payload.assignedQueue
          : 'Operations Escalation Queue',
      priority,
      slaTargetHours: slaHours,
      evidenceIds: action.evidenceIds,
      policyDocIds: action.policyDocIds,
      approvedBy: action.approvedBy || principal.email,
    });

    action.status = 'executed';
    action.handoffStatus = stub.isSandbox ? 'sandbox_delivered' : 'live_delivered';
    action.executedAt = stub.createdAt;
    action.externalReferenceId = stub.externalReferenceId;
    action.executionSummary = stub.summary;

    const handoffRecord: ExternalHandoffRecord = {
      handoffId: `hnd_${crypto.randomBytes(5).toString('hex')}`,
      tenantId: action.tenantId,
      interactionId: action.interactionId,
      actionId: action.actionId,
      destinationSystem: 'MyMark ResolveIQ (Sandbox)',
      handoffType: 'resolveiq_issue',
      externalReferenceId: stub.externalReferenceId,
      status: 'sandbox_delivered',
      priority: stub.priority,
      slaTargetHours: stub.slaTargetHours,
      evidenceIds: [...action.evidenceIds],
      payload: { ...action.payloadPreview, approvedBy: action.approvedBy || principal.email },
      createdAt: stub.createdAt,
      updatedAt: stub.updatedAt,
      isSandbox: stub.isSandbox,
    };

    return {
      ok: true,
      httpStatus: 200,
      message: stub.summary,
      action,
      handoffRecord,
      idempotentReplay: stub.idempotentReplay,
      executionRecord: {
        externalRecordId: stub.externalReferenceId,
        status: 'completed',
        duplicatePrevented: stub.idempotentReplay,
        summary: stub.summary,
      },
    };
  }

  // Execute Sandbox CRM Case (preserved for regression parity)
  if (action.actionType === 'create_sandbox_crm_case') {
    const payload = action.payloadPreview;
    const exec = sandboxCrmErpConnector.createSandboxCase({
      idempotencyKey: action.idempotencyKey,
      customerId: typeof payload.customerId === 'string' ? payload.customerId : undefined,
      subject: typeof payload.subject === 'string' ? payload.subject : action.title,
      summary: action.description,
      assignedDepartment:
        typeof payload.assignedDepartment === 'string'
          ? payload.assignedDepartment
          : 'Application Support',
      priority:
        payload.priority === 'urgent' ||
        payload.priority === 'high' ||
        payload.priority === 'low'
          ? payload.priority
          : 'medium',
      evidenceIds: action.evidenceIds,
      policyDocIds: action.policyDocIds,
    });

    action.status = 'executed';
    action.handoffStatus = 'sandbox_delivered';
    action.executedAt = exec.executedAt;
    action.externalReferenceId = exec.externalReferenceId;
    action.executionSummary = exec.summary;

    return {
      ok: true,
      httpStatus: 200,
      message: exec.summary,
      action,
      idempotentReplay: exec.idempotentReplay,
      executionRecord: {
        externalRecordId: exec.externalReferenceId,
        status: 'completed',
        duplicatePrevented: exec.idempotentReplay,
        summary: exec.summary,
      },
    };
  }

  // Execute Internal Tier 1 / Tier 2 actions
  const internalRef = `INT-ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  action.status = 'executed';
  action.handoffStatus = 'not_sent';
  action.executedAt = now;
  action.externalReferenceId = internalRef;
  action.executionSummary = `Internal action ${internalRef} executed in MyMark Conversation Intelligence (${action.targetSystem}).`;

  return {
    ok: true,
    httpStatus: 200,
    message: action.executionSummary,
    action,
    idempotentReplay: false,
    executionRecord: {
      externalRecordId: internalRef,
      status: 'completed',
      duplicatePrevented: false,
      summary: action.executionSummary,
    },
  };
}

export function approveAndExecuteAction(params: {
  action: ProposedAction;
  principal: AuthenticatedPrincipal;
}): ActionExecutionOutcome {
  const approved = approveProposedAction(params);
  if (!approved.ok) return approved;
  return executeProposedAction(params);
}

export function rejectProposedAction(params: {
  action: ProposedAction;
  principal: AuthenticatedPrincipal;
  reason?: string;
}): ActionExecutionOutcome {
  const { action, principal, reason } = params;

  if (
    action.tier === 'restricted' ||
    action.status === 'blocked_restricted' ||
    RESTRICTED_ACTION_TYPES.has(action.actionType as AllowedActionType)
  ) {
    return {
      ok: false,
      httpStatus: 403,
      message: 'Restricted Tier 4 actions are already hard-blocked.',
      action,
    };
  }

  if (action.status === 'executed') {
    return {
      ok: false,
      httpStatus: 409,
      message: 'Executed actions cannot be rejected retroactively.',
      action,
    };
  }

  if (!hasTenantPermission(principal.role, 'approve_actions')) {
    return {
      ok: false,
      httpStatus: 403,
      message: `Role "${principal.role}" cannot reject governed actions.`,
      action,
    };
  }

  action.status = 'rejected';
  action.approvalState = 'rejected';
  action.handoffStatus = 'rejected';
  action.rejectedBy = principal.email;
  action.rejectedAt = new Date().toISOString();
  action.rejectionReason =
    String(reason || '').trim().slice(0, 300) || 'Rejected by human reviewer.';

  return {
    ok: true,
    httpStatus: 200,
    message: `Action ${action.actionId} rejected by ${principal.email}.`,
    action,
  };
}
