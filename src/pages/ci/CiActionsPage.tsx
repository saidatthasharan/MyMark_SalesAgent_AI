import React, { useState } from 'react';
import { Check, ExternalLink, ShieldBan, X } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { ActionHandoffCategory, ProposedAction } from '../../types/ci';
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

const CATEGORY_TABS: { key: 'all' | ActionHandoffCategory; label: string }[] = [
  { key: 'all', label: 'All Actions' },
  { key: 'internal_review', label: 'Internal Review' },
  { key: 'crm_activity_publication', label: 'CRM Activity Sync' },
  { key: 'resolveiq_issue_handoff', label: 'ResolveIQ Issue Handoff' },
  { key: 'restricted_blocked', label: 'Restricted (Blocked)' },
];

export function CiActionsPage() {
  const { workspace, busyAction, decideAction } = useCi();
  const actions = workspace?.actions || [];
  const handoffs = workspace?.handoffs || [];
  const [categoryFilter, setCategoryFilter] = useState<'all' | ActionHandoffCategory>('all');

  const filtered =
    categoryFilter === 'all'
      ? actions
      : actions.filter((a) => a.handoffCategory === categoryFilter);

  const toneForStatus = (a: ProposedAction) => {
    if (a.status === 'executed') return 'ok';
    if (a.status === 'blocked_restricted' || a.status === 'rejected') return 'error';
    if (a.requiresApproval) return 'warn';
    return 'accent';
  };

  return (
    <div className="space-y-6">
      <Banner
        tone="info"
        title="4-Tier Action Governance & Ecosystem Boundaries"
        message="Conversation Intelligence recommends actions and hands off approved payloads to MyMark CRM (Sandbox) for activity logging and MyMark ResolveIQ (Sandbox) for issue resolution. Tier 4 Restricted financial or binding commitments are hard-blocked."
      />

      <Panel>
        <SectionHeader
          title="Findings, Recommended Actions & Handoff Queue"
          description="Approve or reject governed actions. All downstream CRM and ResolveIQ handoffs record traceable SBX-* references and full audit entries."
        />

        {/* Category Filter Tabs */}
        <div className="px-5 py-3 border-b border-slate-200/80 bg-slate-50/50 flex flex-wrap items-center gap-1.5">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCategoryFilter(tab.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                categoryFilter === tab.key
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No actions in this category"
            description="Ingest and analyse completed interactions to generate governed recommendations, CRM activity publications, and ResolveIQ handoffs."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((act) => (
              <div key={act.actionId} className="p-5 space-y-3 text-xs">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{act.title}</span>
                      <StatusText
                        tone={toneForStatus(act)}
                        label={formatLabel(act.status)}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Tier: {formatLabel(act.tier)} · Category: {formatLabel(act.handoffCategory)} ·
                      Target: <span className="font-medium text-slate-700">{act.targetSystem}</span>{' '}
                      · Handoff Status: {formatLabel(act.handoffStatus)}
                    </p>
                    <p className="text-slate-600 leading-relaxed">{act.description}</p>
                    {act.blockedReason && (
                      <p className="text-red-700 font-medium flex items-center gap-1.5 pt-1">
                        <ShieldBan className="w-3.5 h-3.5 shrink-0" />
                        {act.blockedReason}
                      </p>
                    )}
                    {act.executionSummary && (
                      <p className="text-emerald-800 pt-1">
                        <span className="font-mono font-semibold">{act.externalReferenceId}</span> —{' '}
                        {act.executionSummary}
                      </p>
                    )}
                    <p className="text-[11px] font-mono text-slate-400">
                      Evidence: {act.evidenceIds.join(', ') || 'None'} · Policies:{' '}
                      {act.policyDocIds.join(', ') || 'None'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {act.status === 'proposed' && (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          loading={busyAction === `action_${act.actionId}`}
                          onClick={() => void decideAction(act.actionId, 'approve')}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {act.requiresApproval ? 'Approve & Execute' : 'Execute'}
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={busyAction === `action_${act.actionId}`}
                          onClick={() =>
                            void decideAction(
                              act.actionId,
                              'reject',
                              'Rejected during human governance review.'
                            )
                          }
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </Button>
                      </>
                    )}
                    {act.status === 'blocked_restricted' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={busyAction === `action_${act.actionId}`}
                        onClick={() => void decideAction(act.actionId, 'approve')}
                      >
                        Verify Hard Block
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* External Ecosystem Handoff Log (MyMark CRM & MyMark ResolveIQ) */}
      <Panel>
        <SectionHeader
          title="Delivered Ecosystem Handoff References"
          description="Traceable references returned by MyMark CRM (Sandbox) and MyMark ResolveIQ (Sandbox) after human approval."
        />
        {handoffs.length === 0 ? (
          <EmptyState
            title="No external handoffs delivered yet"
            description="Approve a CRM Activity Publication or ResolveIQ Issue Handoff above to record its external reference and sync status."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium bg-slate-50/50">
                  <th className="py-2.5 px-4">External Reference</th>
                  <th className="py-2.5 px-4">Destination System</th>
                  <th className="py-2.5 px-4">Handoff Type</th>
                  <th className="py-2.5 px-4">Priority / SLA</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Delivered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {handoffs.map((h) => (
                  <tr key={h.handoffId}>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <ExternalLink className="w-3.5 h-3.5 text-blue-700" />
                        {h.externalReferenceId}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{h.destinationSystem}</td>
                    <td className="py-3 px-4 text-slate-600">{formatLabel(h.handoffType)}</td>
                    <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
                      {h.priority ? h.priority.toUpperCase() : '—'}
                      {h.slaTargetHours ? ` · ${h.slaTargetHours}h SLA` : ''}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText tone="ok" label={formatLabel(h.status)} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatShortDate(h.createdAt)}
                    </td>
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
