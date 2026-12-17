import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { ActionsPresetFilter, useCi } from '../../context/CiContext';
import { ProposedAction } from '../../types/ci';
import {
  Banner,
  Button,
  CollapsibleSection,
  ConfirmDialog,
  EmptyState,
  HelpTooltip,
  Panel,
  SectionHeader,
  StatusText,
  formatShortDate,
} from '../../components/ui/Primitives';
import {
  CONTEXTUAL_HELP,
  getActionButtonLabel,
  getActionDestinationLabel,
  getActionStatusMeta,
  getPriorityMeta,
} from '../../lib/businessLabels';

const FILTER_TABS: { key: ActionsPresetFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending_approval', label: 'Waiting for approval' },
  { key: 'internal_review', label: 'Internal team review' },
  { key: 'crm_activity_publication', label: 'Send to MyMark CRM' },
  { key: 'resolveiq_issue_handoff', label: 'Send to MyMark ResolveIQ' },
  { key: 'restricted_blocked', label: 'Blocked by company rule' },
];

export function CiActionsPage() {
  const {
    workspace,
    busyAction,
    actionsPresetFilter,
    clearActionsPresetFilter,
    openConversation,
    navigateToInbox,
    decideAction,
  } = useCi();

  const [activeTab, setActiveTab] = useState<ActionsPresetFilter>('all');
  const [pendingDecision, setPendingDecision] = useState<{
    action: ProposedAction;
    decision: 'approve' | 'reject';
  } | null>(null);

  useEffect(() => {
    if (!actionsPresetFilter) return;
    setActiveTab(actionsPresetFilter);
    clearActionsPresetFilter();
  }, [actionsPresetFilter, clearActionsPresetFilter]);

  const tabCounts = useMemo(() => {
    const actions = workspace?.actions ?? [];
    return {
      all: actions.length,
      pending_approval: actions.filter((a) => a.status === 'proposed' && a.requiresApproval).length,
      internal_review: actions.filter((a) => a.handoffCategory === 'internal_review').length,
      crm_activity_publication: actions.filter(
        (a) => a.handoffCategory === 'crm_activity_publication'
      ).length,
      resolveiq_issue_handoff: actions.filter(
        (a) => a.handoffCategory === 'resolveiq_issue_handoff'
      ).length,
      restricted_blocked: actions.filter((a) => a.handoffCategory === 'restricted_blocked').length,
    };
  }, [workspace]);

  const filteredActions = useMemo(() => {
    const actions = workspace?.actions ?? [];
    if (activeTab === 'all') return actions;
    if (activeTab === 'pending_approval') {
      return actions.filter((a) => a.status === 'proposed' && a.requiresApproval);
    }
    return actions.filter((a) => a.handoffCategory === activeTab);
  }, [workspace, activeTab]);

  if (!workspace) return null;

  const canApprove = ['tenant_admin', 'ops_manager', 'approver'].includes(workspace.principal.role);

  const handleConfirmDecision = async (reason?: string) => {
    if (!pendingDecision) return;
    await decideAction(pendingDecision.action.actionId, pendingDecision.decision, reason);
    setPendingDecision(null);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Recommended Actions</h1>
            <HelpTooltip
              label="Recommended actions"
              explanation={CONTEXTUAL_HELP.recommendedAction}
            />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Review suggested next steps from customer conversations, approve what should move
            forward, and send verified updates to MyMark CRM or MyMark ResolveIQ.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigateToInbox()}>
          View conversations
        </Button>
      </div>

      {!canApprove && (
        <Banner
          tone="info"
          title="View-only approval access"
          message="Your current role can review suggested actions, while managers or approvers confirm and send them."
        />
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        {FILTER_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const count = tabCounts[tab.key];
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center gap-2 ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  isActive ? 'text-slate-300' : 'text-slate-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Actions List */}
      <Panel>
        {filteredActions.length === 0 ? (
          <EmptyState
            title={
              workspace.actions.length === 0
                ? 'No recommended actions yet'
                : 'No actions in this view'
            }
            description={
              workspace.actions.length === 0
                ? 'Analyse a customer conversation first to generate clear, evidence-backed next steps.'
                : 'Switch to another tab to view other recommended actions.'
            }
            action={
              workspace.actions.length === 0 ? (
                <Button variant="primary" size="sm" onClick={() => navigateToInbox()}>
                  Go to Customer Conversations
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => setActiveTab('all')}>
                  Show all actions
                </Button>
              )
            }
          />
        ) : (
          <div className="divide-y divide-slate-200/80">
            {filteredActions.map((action) => {
              const interaction = workspace.interactions.find(
                (i) => i.interactionId === action.interactionId
              );
              const analysis = workspace.analyses[action.interactionId];
              const statusMeta = getActionStatusMeta(action);
              const customerName =
                interaction?.correlation.crmRecord?.fullName ||
                interaction?.identityClaims.claimedName ||
                interaction?.externalInteractionId ||
                'Customer conversation';

              const supportingQuotes = (analysis?.evidenceReferences ?? []).filter((ev) =>
                action.evidenceIds.includes(ev.evidenceId)
              );

              const showDestination = action.destinationSystemType !== 'internal';
              const isPending = action.status === 'proposed';

              return (
                <div key={action.actionId} className="p-5 space-y-3">
                  {/* Top Row: Title, Customer, Status */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-slate-900">{action.title}</h3>
                        <StatusText tone={statusMeta.tone} label={statusMeta.label} />
                      </div>
                      <p className="text-xs text-slate-500">
                        Customer: <span className="font-medium text-slate-800">{customerName}</span>
                        {interaction && (
                          <>
                            {' · '}
                            <span className="font-mono text-[11px]">
                              {interaction.externalInteractionId}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openConversation(action.interactionId)}
                      >
                        Review conversation
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Button>
                      {isPending && canApprove && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            loading={busyAction === `action_${action.actionId}`}
                            onClick={() => setPendingDecision({ action, decision: 'approve' })}
                          >
                            {getActionButtonLabel(action)}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busyAction === `action_${action.actionId}`}
                            onClick={() => setPendingDecision({ action, decision: 'reject' })}
                          >
                            Decline
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Structured Business Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-1">
                    <div className="md:col-span-2 space-y-2">
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">
                          Why this is recommended
                        </p>
                        <p className="text-slate-700 mt-0.5 leading-relaxed">{action.description}</p>
                      </div>

                      {supportingQuotes.length > 0 && (
                        <div>
                          <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                            Supporting conversation evidence
                            <HelpTooltip label="Evidence" explanation={CONTEXTUAL_HELP.evidence} />
                          </p>
                          <p className="text-slate-600 mt-0.5 italic leading-relaxed">
                            “{supportingQuotes[0].quote}”
                          </p>
                        </div>
                      )}

                      {action.blockedReason && (
                        <p className="text-red-700 font-medium leading-relaxed">
                          Stopped automatically: {action.blockedReason}
                        </p>
                      )}
                      {action.rejectionReason && (
                        <p className="text-slate-500">Decline note: {action.rejectionReason}</p>
                      )}
                    </div>

                    <div className="space-y-2 border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-4">
                      {showDestination && (
                        <div>
                          <p className="text-[11px] font-medium text-slate-500">
                            Suggested destination
                          </p>
                          <p className="text-slate-900 font-medium mt-0.5">
                            {getActionDestinationLabel(action)}
                          </p>
                        </div>
                      )}
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">Approval step</p>
                        <p className="text-slate-700 mt-0.5">
                          {action.status === 'blocked_restricted'
                            ? 'Not allowed by company rule'
                            : action.requiresApproval
                              ? 'Manager approval required'
                              : 'Team confirmation recommended'}
                        </p>
                      </div>
                      {action.externalReferenceId && (
                        <div>
                          <p className="text-[11px] font-medium text-slate-500">
                            Delivered reference
                          </p>
                          <p className="font-mono text-emerald-700 mt-0.5">
                            {action.externalReferenceId}
                          </p>
                        </div>
                      )}
                      {action.approvedBy && (
                        <p className="text-[11px] text-slate-500">
                          Confirmed by {action.approvedBy}
                          {action.executedAt ? ` · ${formatShortDate(action.executedAt)}` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Technical Payload hidden by default */}
                  {Object.keys(action.payloadPreview || {}).length > 0 && (
                    <div className="-mx-5 -mb-5 mt-2">
                      <CollapsibleSection
                        title="Advanced details: Information included with this action"
                        summary="Optional technical preview for administrators"
                      >
                        <pre className="text-[11px] font-mono text-slate-700 bg-slate-50 rounded-md p-3 overflow-x-auto">
                          {JSON.stringify(action.payloadPreview, null, 2)}
                        </pre>
                      </CollapsibleSection>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Sent to Connected Systems History */}
      {workspace.handoffs.length > 0 && (
        <Panel>
          <SectionHeader
            title="Sent to Connected Business Systems"
            description="Approved updates delivered to MyMark CRM or MyMark ResolveIQ (sandbox mode)."
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">System</th>
                  <th className="py-3 px-4">Reference ID</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Sent at</th>
                  <th className="py-3 px-4 text-right">Conversation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {workspace.handoffs.map((h) => {
                  const priority = h.priority ? getPriorityMeta(h.priority) : null;
                  return (
                    <tr key={h.handoffId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {h.destinationSystem}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 tabular-nums">
                        {h.externalReferenceId}
                      </td>
                      <td className="py-3 px-4">
                        {priority ? (
                          <StatusText tone={priority.tone} label={priority.label} />
                        ) : (
                          <span className="text-slate-400">Standard</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText
                          tone={h.status === 'failed' ? 'error' : 'ok'}
                          label={h.isSandbox ? 'Delivered (Sandbox)' : 'Delivered'}
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatShortDate(h.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openConversation(h.interactionId)}
                        >
                          Open
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingDecision)}
        onClose={() => setPendingDecision(null)}
        onConfirm={(reason) => void handleConfirmDecision(reason)}
        title={
          pendingDecision?.decision === 'approve'
            ? 'Confirm recommended action'
            : 'Decline recommended action'
        }
        description={
          pendingDecision?.decision === 'approve'
            ? `Proceed with "${pendingDecision.action.title}"? ${
                pendingDecision.action.destinationSystemType !== 'internal'
                  ? `An approved summary will be sent to ${getActionDestinationLabel(pendingDecision.action)}.`
                  : 'This will confirm the action for your internal team.'
              }`
            : `Declining "${pendingDecision?.action.title ?? ''}" will cancel this recommendation and record your decision.`
        }
        confirmLabel={
          pendingDecision
            ? pendingDecision.decision === 'approve'
              ? getActionButtonLabel(pendingDecision.action)
              : 'Decline action'
            : 'Confirm'
        }
        confirmVariant={pendingDecision?.decision === 'reject' ? 'danger' : 'primary'}
        loading={Boolean(
          pendingDecision && busyAction === `action_${pendingDecision.action.actionId}`
        )}
        requireReason={pendingDecision?.decision === 'reject'}
        reasonLabel="Reason for declining (optional)"
        reasonPlaceholder="e.g. Handled directly by account manager"
      />
    </div>
  );
}
