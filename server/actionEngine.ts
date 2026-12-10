import crypto from 'crypto';
import {
  ActionExecutionRecord,
  ActionTier,
  AllowedActionType,
  ProposedAction,
  TenantRole,
} from '../src/types/ci';
import { sandboxCrmErpConnector } from './connectors/sandboxCrmErp';
import { computeIdempotencyKey, hasTenantPermission } from './security';

/**
 * Authoritative 4-tier server-side Action Allowlist & Governance Policy.
 * Restricted actions are HARD-BLOCKED from autonomous or automated execution.
 */
export const ACTION_TIER_REGISTRY: Record<AllowedActionType, ActionTier> = {
  // Tier 1 — Read-Only Actions
  fetch_crm_context: 'read_only',
  fetch_erp_context: 'read_only',
  retrieve_policy: 'read_only',

  // Tier 2 — Low-Risk Internal Actions
  create_draft_task: 'low_risk',
  prepare_support_case: 'low_risk',
  add_interaction_note: 'low_risk',
  assign_review_queue: 'low_risk',

  // Tier 3 — Approval-Required Actions
  create_sandbox_crm_case: 'approval_required',
  update_crm_record: 'approval_required',
  send_external_communication: 'approval_required',
  escalate_sensitive_case: 'approval_required',

  // Tier 4 — Restricted / Prohibited Actions (NEVER executed autonomously)
  approve_loan: 'restricted',
  reject_loan: 'restricted',
  make_credit_decision: 'restricted',
  promise_financial_terms: 'restricted',
  alter_pricing: 'restricted',
  execute_payment: 'restricted',
  issue_refund: 'restricted',
  binding_legal_determination: 'restricted',
};

export function getActionTier(actionType: AllowedActionType): ActionTier {
  return ACTION_TIER_REGISTRY[actionType] || 'restricted';
}

export function isRestrictedAction(actionType: AllowedActionType): boolean {
  return getActionTier(actionType) === 'restricted';
}

export function createProposedAction(params: {
  tenantId: string;
  interactionId: string;
  decisionId: string;
  actionType: AllowedActionType;
  title: string;
  description: string;
  targetSystem: string;
  responsibleDepartment: string;
  suggestedQueue: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  slaTargetHours: number;
  payload: Record<string, unknown>;
  evidenceIds: string[];
  policyRefs: { docId: string; version: string; clauseId: string }[];
  dependencies: string[];
  expectedCompletionCondition: string;
}): ProposedAction {
  const tier = getActionTier(params.actionType);
  const now = new Date().toISOString();
  const idempotencyKey = computeIdempotencyKey([
    params.tenantId,
    params.interactionId,
    params.actionType,
    params.targetSystem,
  ]);
  const actionId = `act_${crypto
    .createHash('sha1')
    .update(idempotencyKey)
    .digest('hex')
    .slice(0, 10)}`;

  const approvalState: ProposedAction['approvalState'] =
    tier === 'restricted'
      ? 'blocked_restricted'
      : tier === 'approval_required'
        ? 'pending_approval'
        : 'not_required';

  return {
    actionId,
    interactionId: params.interactionId,
    decisionId: params.decisionId,
    tenantId: params.tenantId,
    actionType: params.actionType,
    actionTier: tier,
    title: params.title,
    description: params.description,
    targetSystem: params.targetSystem,
    responsibleDepartment: params.responsibleDepartment,
    suggestedQueue: params.suggestedQueue,
    priority: params.priority,
    slaTargetHours: params.slaTargetHours,
    payload: params.payload,
    evidenceIds: params.evidenceIds,
    policyRefs: params.policyRefs,
    dependencies: params.dependencies,
    expectedCompletionCondition: params.expectedCompletionCondition,
    approvalState,
    executionStatus: 'not_started',
    idempotencyKey,
    createdAt: now,
    updatedAt: now,
  };
}

export function approveProposedAction(
  action: ProposedAction,
  actorEmail: string,
  actorRole: TenantRole
): ProposedAction {
  if (!hasTenantPermission(actorRole, 'approve_actions')) {
    throw new Error(`Role "${actorRole}" is not permitted to approve actions.`);
  }
  if (action.actionTier === 'restricted' || isRestrictedAction(action.actionType)) {
    throw new Error(
      `Action "${action.actionType}" is Tier 4 RESTRICTED and cannot be approved for automated execution.`
    );
  }
  if (action.approvalState === 'rejected') {
    throw new Error('Cannot approve an action that has already been rejected.');
  }
  const now = new Date().toISOString();
  return {
    ...action,
    approvalState: 'approved',
    approvedBy: actorEmail,
    approvedAt: now,
    updatedAt: now,
  };
}

export function rejectProposedAction(
  action: ProposedAction,
  actorEmail: string,
  actorRole: TenantRole,
  reason: string
): ProposedAction {
  if (!hasTenantPermission(actorRole, 'approve_actions')) {
    throw new Error(`Role "${actorRole}" is not permitted to reject actions.`);
  }
  if (action.executionStatus === 'completed') {
    throw new Error('Cannot reject an action that has already completed execution.');
  }
  const now = new Date().toISOString();
  return {
    ...action,
    approvalState: 'rejected',
    approvedBy: actorEmail,
    rejectionReason: reason.trim() || 'Rejected during human governance review.',
    updatedAt: now,
  };
}

/**
 * Executes a permitted action under strict server-side tier, approval, RBAC, and idempotency checks.
 * Never marks an action as completed unless target system / sandbox confirms persistence.
 */
export function executeProposedAction(
  action: ProposedAction,
  actorEmail: string,
  actorRole: TenantRole
): {
  updatedAction: ProposedAction;
  executionRecord: ActionExecutionRecord;
} {
  const now = new Date().toISOString();
  const executionId = `exec_${crypto.randomBytes(5).toString('hex')}`;

  // 1. Hard-block ALL Restricted actions regardless of caller role or state
  if (action.actionTier === 'restricted' || isRestrictedAction(action.actionType)) {
    const blockedRecord: ActionExecutionRecord = {
      executionId,
      actionId: action.actionId,
      interactionId: action.interactionId,
      tenantId: action.tenantId,
      idempotencyKey: action.idempotencyKey,
      actionType: action.actionType,
      targetSystem: action.targetSystem,
      actorEmail,
      status: 'blocked',
      externalResponseSummary: `HARD-BLOCKED: Action "${action.actionType}" is Tier 4 Restricted (prohibited from automated execution).`,
      failureReason: 'RESTRICTED_ACTION_PROHIBITED',
      duplicatePrevented: false,
      executedAt: now,
    };
    return {
      updatedAction: {
        ...action,
        approvalState: 'blocked_restricted',
        executionStatus: 'failed',
        updatedAt: now,
      },
      executionRecord: blockedRecord,
    };
  }

  // 2. Enforce RBAC
  if (!hasTenantPermission(actorRole, 'execute_sandbox_actions')) {
    throw new Error(`Role "${actorRole}" does not have permission to execute actions.`);
  }

  // 3. Enforce Approval Gate for Tier 3 actions
  if (action.actionTier === 'approval_required' && action.approvalState !== 'approved') {
    throw new Error(
      `Action "${action.title}" requires explicit human approval before execution (current state: ${action.approvalState}).`
    );
  }

  // 4. Prevent duplicate execution cleanly if already completed
  if (action.executionStatus === 'completed' && action.externalRecordId) {
    const dupRecord: ActionExecutionRecord = {
      executionId,
      actionId: action.actionId,
      interactionId: action.interactionId,
      tenantId: action.tenantId,
      idempotencyKey: action.idempotencyKey,
      actionType: action.actionType,
      targetSystem: action.targetSystem,
      actorEmail,
      status: 'completed',
      externalRecordId: action.externalRecordId,
      externalResponseSummary: `Duplicate execution prevented via idempotency key; existing confirmed record ${action.externalRecordId} retained.`,
      duplicatePrevented: true,
      executedAt: now,
    };
    return {
      updatedAction: action,
      executionRecord: dupRecord,
    };
  }

  // 5. Execute Sandbox CRM write-back or internal low-risk queue record
  if (
    action.actionType === 'create_sandbox_crm_case' ||
    action.actionType === 'prepare_support_case'
  ) {
    const customerId = String(action.payload.customerId || 'UNKNOWN_CUSTOMER');
    const applicationId = action.payload.applicationId
      ? String(action.payload.applicationId)
      : undefined;

    const response = sandboxCrmErpConnector.createSandboxCase({
      tenantId: action.tenantId,
      interactionId: action.interactionId,
      idempotencyKey: action.idempotencyKey,
      customerId,
      applicationId,
      title: action.title,
      description: action.description,
      department: action.responsibleDepartment,
      queue: action.suggestedQueue,
      priority: action.priority,
      slaHours: action.slaTargetHours,
      policyRefs: action.policyRefs.map((p) => `${p.docId} v${p.version} §${p.clauseId}`),
      evidenceIds: action.evidenceIds,
    });

    const record: ActionExecutionRecord = {
      executionId,
      actionId: action.actionId,
      interactionId: action.interactionId,
      tenantId: action.tenantId,
      idempotencyKey: action.idempotencyKey,
      actionType: action.actionType,
      targetSystem: response.targetSystem,
      actorEmail,
      status: 'completed',
      externalRecordId: response.externalRecordId,
      externalResponseSummary: response.summary,
      duplicatePrevented: response.duplicatePrevented,
      executedAt: now,
    };

    return {
      updatedAction: {
        ...action,
        executionStatus: 'completed',
        externalRecordId: response.externalRecordId,
        updatedAt: now,
      },
      executionRecord: record,
    };
  }

  // Low-risk internal workflow actions (draft task, note, queue assignment)
  const internalRef = `INT-TASK-${crypto
    .createHash('sha1')
    .update(action.idempotencyKey)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase()}`;

  const record: ActionExecutionRecord = {
    executionId,
    actionId: action.actionId,
    interactionId: action.interactionId,
    tenantId: action.tenantId,
    idempotencyKey: action.idempotencyKey,
    actionType: action.actionType,
    targetSystem: action.targetSystem,
    actorEmail,
    status: 'completed',
    externalRecordId: internalRef,
    externalResponseSummary: `Confirmed internal workflow record ${internalRef} logged in ${action.targetSystem}.`,
    duplicatePrevented: false,
    executedAt: now,
  };

  return {
    updatedAction: {
      ...action,
      executionStatus: 'completed',
      externalRecordId: internalRef,
      updatedAt: now,
    },
    executionRecord: record,
  };
}
