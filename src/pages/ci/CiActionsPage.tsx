import React from 'react';
import { Check, Play, ShieldBan, X } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import {
  Banner,
  Button,
  EmptyState,
  formatLabel,
  formatShortDate,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

export function CiActionsPage() {
  const {
    workspace,
    busyAction,
    approveAction,
    rejectAction,
    executeAction,
    testRestrictedActionBlock,
    runTeluguDemo,
  } = useCi();

  const bundles = workspace?.interactions || [];
  const allActions = bundles.flatMap((b) =>
    b.actions.map((action) => ({
      action,
      customerName: b.interaction.customerName || b.interaction.customerRef,
      externalRef: b.interaction.externalRef,
    }))
  );
  const allExecutions = bundles.flatMap((b) => b.executions);

  return (
    <div className="space-y-6">
      {/* 4-Tier Governance Policy Reference */}
      <Panel>
        <SectionHeader
          title="4-Tier Action Governance & Execution Control"
          description="Proposed actions are strictly separated from executed actions. An action is only marked completed after target system confirmation returns an externalRecordId."
          action={
            <Button
              variant="danger"
              size="sm"
              loading={busyAction === 'test_restricted'}
              onClick={() => void testRestrictedActionBlock()}
            >
              <ShieldBan className="w-3.5 h-3.5" />
              Verify Tier 4 Restricted Guard
            </Button>
          }
        />
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-md border border-slate-200/90 p-3.5">
            <p className="font-semibold text-slate-900">Tier 1 — Read-Only</p>
            <p className="text-slate-500 mt-1">CRM/ERP context lookup, approved policy retrieval.</p>
          </div>
          <div className="rounded-md border border-slate-200/90 p-3.5">
            <p className="font-semibold text-slate-900">Tier 2 — Low-Risk Internal</p>
            <p className="text-slate-500 mt-1">Draft tasks, internal notes, review queue assignment.</p>
          </div>
          <div className="rounded-md border border-amber-200 bg-amber-50/50 p-3.5">
            <p className="font-semibold text-amber-950">Tier 3 — Approval-Required</p>
            <p className="text-amber-900/80 mt-1">
              Sandbox CRM case creation, CRM updates, external communications. Requires human sign-off.
            </p>
          </div>
          <div className="rounded-md border border-red-200 bg-red-50/50 p-3.5">
            <p className="font-semibold text-red-900">Tier 4 — Restricted (Blocked)</p>
            <p className="text-red-900/80 mt-1">
              Loan approvals/rejections, credit decisions, pricing changes, payments, refunds. Hard-blocked.
            </p>
          </div>
        </div>
      </Panel>

      {/* Proposed Actions Queue */}
      <Panel>
        <SectionHeader
          title="Proposed Actions & Approval Queue"
          description="Approve Tier 3 actions before executing write-back into MyMark Sandbox CRM. Re-executing a completed action verifies idempotent duplicate prevention."
        />

        {allActions.length === 0 ? (
          <EmptyState
            title="No proposed actions yet"
            description="Run the Telugu-English Application Support demo to generate an approval-gated Sandbox CRM case for Suresh Reddy (APP-PL-2026-4419)."
            action={
              <Button
                variant="primary"
                loading={busyAction === 'demo_telugu'}
                onClick={() => void runTeluguDemo(false)}
              >
                Run Telugu-English Demo Scenario
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {allActions.map(({ action, customerName, externalRef }) => {
              const needsApproval =
                action.actionTier === 'approval_required' &&
                action.approvalState === 'pending_approval';
              const canExecute =
                action.actionTier !== 'restricted' &&
                action.approvalState !== 'rejected' &&
                (action.actionTier !== 'approval_required' || action.approvalState === 'approved');

              return (
                <div key={action.actionId} className="p-5 space-y-3 text-xs">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900 text-sm">{action.title}</span>
                        <StatusText
                          tone={
                            action.actionTier === 'restricted'
                              ? 'error'
                              : action.actionTier === 'approval_required'
                                ? 'warn'
                                : 'accent'
                          }
                          label={formatLabel(action.actionTier)}
                        />
                        <StatusText
                          tone={
                            action.executionStatus === 'completed'
                              ? 'ok'
                              : action.approvalState === 'approved'
                                ? 'accent'
                                : action.approvalState === 'rejected'
                                  ? 'error'
                                  : 'warn'
                          }
                          label={
                            action.executionStatus === 'completed'
                              ? `Executed (${action.externalRecordId})`
                              : formatLabel(action.approvalState)
                          }
                        />
                      </div>
                      <p className="text-slate-600 leading-relaxed">{action.description}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 font-mono pt-1">
                        <span>Customer: {customerName} ({externalRef})</span>
                        <span>Target: {action.targetSystem}</span>
                        <span>Dept: {action.responsibleDepartment}</span>
                        <span>SLA: {action.slaTargetHours}h</span>
                        <span>Idempotency: {action.idempotencyKey.slice(0, 12)}...</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {needsApproval && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            loading={busyAction === `approve_${action.actionId}`}
                            onClick={() => void approveAction(action.actionId)}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve Action
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            loading={busyAction === `reject_${action.actionId}`}
                            onClick={() =>
                              void rejectAction(action.actionId, 'Rejected during reviewer check.')
                            }
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </Button>
                        </>
                      )}

                      {canExecute && (
                        <Button
                          variant={action.executionStatus === 'completed' ? 'secondary' : 'primary'}
                          size="sm"
                          loading={busyAction === `execute_${action.actionId}`}
                          onClick={() => void executeAction(action.actionId)}
                        >
                          <Play className="w-3.5 h-3.5" />
                          {action.executionStatus === 'completed'
                            ? 'Test Idempotent Re-Execution'
                            : 'Execute in Sandbox CRM'}
                        </Button>
                      )}
                    </div>
                  </div>

                  {action.externalRecordId && (
                    <Banner
                      tone="success"
                      title="Confirmed External Record"
                      message={`Target system (${action.targetSystem}) confirmed creation of record ${action.externalRecordId}. Approved by ${action.approvedBy || 'System (Tier 2)'}.`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Immutable Action Execution Audit Trail */}
      <Panel>
        <SectionHeader
          title="Immutable Action Execution Ledger"
          description="Every execution attempt, externalRecordId confirmation, duplicate prevention, or Restricted-tier block is recorded permanently."
        />
        {allExecutions.length === 0 ? (
          <EmptyState
            title="No actions executed yet"
            description="Approve and execute a Tier 3 action above to generate a confirmed Sandbox CRM case and execution record."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200/80 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-5">Timestamp</th>
                  <th className="py-3 px-4">Action / Target</th>
                  <th className="py-3 px-4">External Record ID</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-5">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allExecutions.map((ex) => (
                  <tr key={ex.executionId}>
                    <td className="py-3 px-5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatShortDate(ex.executedAt)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{formatLabel(ex.actionType)}</p>
                      <p className="text-[11px] text-slate-500">{ex.targetSystem}</p>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {ex.externalRecordId || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText
                        tone={
                          ex.status === 'blocked'
                            ? 'error'
                            : ex.duplicatePrevented
                              ? 'warn'
                              : 'ok'
                        }
                        label={
                          ex.duplicatePrevented
                            ? 'Duplicate Prevented'
                            : formatLabel(ex.status)
                        }
                      />
                    </td>
                    <td className="py-3 px-5 text-slate-600">{ex.externalResponseSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
