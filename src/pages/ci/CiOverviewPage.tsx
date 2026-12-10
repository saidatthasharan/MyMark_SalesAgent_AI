import React from 'react';
import { ArrowRight, CheckCircle2, Play, ShieldCheck } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { CiModuleId } from '../../types/ci';
import {
  Button,
  EmptyState,
  formatLabel,
  formatShortDate,
  MetricTile,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

export function CiOverviewPage({
  onNavigate,
}: {
  onNavigate: (module: CiModuleId, interactionId?: string) => void;
}) {
  const { workspace, busyAction, runTeluguDemo } = useCi();
  const interactions = workspace?.interactions || [];
  const allActions = interactions.flatMap((b) => b.actions);
  const pendingApprovals = allActions.filter((a) => a.approvalState === 'pending_approval').length;
  const confirmedCases = interactions
    .flatMap((b) => b.executions)
    .filter((e) => e.status === 'completed' && !e.duplicatePrevented && e.externalRecordId).length;
  const activePolicies = (workspace?.policies || []).filter(
    (p) => p.approvalStatus === 'approved'
  ).length;

  const handleRunDemo = async () => {
    const id = await runTeluguDemo(false);
    if (id) onNavigate('intelligence', id);
  };

  return (
    <div className="space-y-6">
      {/* Controlled MVP Vertical Slice Banner */}
      <Panel className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-medium text-blue-700">
              Post-Interaction Intelligence &amp; Workflow Orchestration
            </p>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Process completed customer interactions with verified evidence and governed actions
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              MyMark does not conduct live customer conversations or act as a sales chatbot. It ingests
              completed interactions from external AI callers, telecallers, or contact centres, correlates
              CRM/ERP records, evaluates approved company policies, routes to the owning department, and
              executes approval-gated workflow actions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              variant="primary"
              loading={busyAction === 'demo_telugu'}
              onClick={() => void handleRunDemo()}
            >
              <Play className="w-3.5 h-3.5" />
              Run Telugu-English Loan Support Demo
            </Button>
            <Button variant="secondary" onClick={() => onNavigate('inbox')}>
              Ingest Transcript
            </Button>
          </div>
        </div>

        {/* End-to-End Pipeline Stages */}
        <div className="mt-5 pt-5 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { step: '1. Ingest', detail: 'Idempotent transcript & metadata' },
            { step: '2. MMI v2', detail: 'Code-mixed Indic + original preserved' },
            { step: '3. Correlate', detail: 'Verified ID Sandbox CRM/ERP' },
            { step: '4. Policy', detail: 'Approved & effective clauses only' },
            { step: '5. Route', detail: 'Owning department (not Sales)' },
            { step: '6. Execute', detail: 'Approval-gated CRM case + audit' },
          ].map((stage) => (
            <div
              key={stage.step}
              className="rounded-md border border-slate-200/80 bg-slate-50/70 px-3 py-2.5"
            >
              <p className="text-xs font-semibold text-slate-900">{stage.step}</p>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{stage.detail}</p>
            </div>
          ))}
        </div>
      </Panel>

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Completed Interactions"
          value={interactions.length}
          subtext="Ingested into this tenant workspace"
        />
        <MetricTile
          label="Pending Human Approvals"
          value={pendingApprovals}
          subtext="Tier 3 actions awaiting sign-off"
        />
        <MetricTile
          label="Confirmed Sandbox CRM Cases"
          value={confirmedCases}
          subtext="Returned verified externalRecordId"
        />
        <MetricTile
          label="Approved Effective Policies"
          value={activePolicies}
          subtext={`${(workspace?.policies || []).length - activePolicies} draft/expired excluded`}
        />
      </div>

      {/* Recent Processed Interactions */}
      <Panel>
        <SectionHeader
          title="Recent Post-Interaction Intelligence Records"
          description="Select any completed interaction to inspect immutable multilingual transcripts, verified evidence provenance, and governed actions."
          action={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('inbox')}>
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          }
        />

        {interactions.length === 0 ? (
          <EmptyState
            title="No completed interactions ingested yet"
            description="Run the Telugu-English personal-loan application-support demonstration to prove end-to-end ingestion, Sandbox CRM/ERP correlation, policy evaluation, Application Support routing, and approval-gated case creation."
            action={
              <Button
                variant="primary"
                loading={busyAction === 'demo_telugu'}
                onClick={() => void handleRunDemo()}
              >
                <Play className="w-3.5 h-3.5" />
                Run Telugu-English Demo Scenario
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-5">Interaction / Ref</th>
                  <th className="py-3 px-4">Language</th>
                  <th className="py-3 px-4">Department Routed</th>
                  <th className="py-3 px-4">CRM/ERP Match</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {interactions.slice(0, 8).map((bundle) => {
                  const { interaction, decision, correlation, analysis } = bundle;
                  return (
                    <tr key={interaction.interactionId} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-slate-900">
                          {interaction.customerName || interaction.customerRef}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {interaction.externalRef} · {formatShortDate(interaction.ingestedAt)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        <span className="font-medium">
                          {interaction.languageSummary.primaryLanguage.toUpperCase()}
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-500">
                          {interaction.languageSummary.codeMixedStyles.join(', ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900">
                          {decision?.departmentName || 'Pending Analysis'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {analysis?.requirement.isSalesLead
                            ? 'Sales Lead'
                            : 'Non-Sales Operational Support'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText
                          tone={
                            correlation?.matchStatus === 'matched_verified'
                              ? 'ok'
                              : correlation?.matchStatus === 'ambiguous_needs_review'
                                ? 'warn'
                                : 'neutral'
                          }
                          label={formatLabel(correlation?.matchStatus || 'pending')}
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText
                          tone={
                            interaction.processingStatus === 'action_completed'
                              ? 'ok'
                              : interaction.processingStatus === 'awaiting_review' ||
                                  interaction.processingStatus === 'action_pending'
                                ? 'warn'
                                : 'accent'
                          }
                          label={formatLabel(interaction.processingStatus)}
                        />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onNavigate('intelligence', interaction.interactionId)}
                        >
                          Open Analysis
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Governance Safeguards Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Panel className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>Active Governance Controls</span>
          </div>
          <ul className="text-xs text-slate-600 space-y-1.5 leading-relaxed">
            <li>• Original transcript evidence is immutable and never overwritten by normalization or redaction.</li>
            <li>• Only approved policies within effective dates are applied; draft and expired versions are skipped.</li>
            <li>• Tier 4 Restricted actions (loan approval, credit decisions, payments, refunds) are hard-blocked.</li>
          </ul>
        </Panel>
        <Panel className="p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-xs">
            <CheckCircle2 className="w-4 h-4 text-blue-700" />
            <span>Sandbox &amp; Ecosystem Transparency</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Customer and application lookups currently operate against clearly labeled{' '}
            <strong>MyMark Sandbox CRM</strong> and <strong>MyMark Sandbox ERP</strong> records.
            MyMark ERP, RevOps, ProcureIQ, and SalesOps IQ connectors remain explicitly marked{' '}
            <strong>Not Connected</strong> until authorised live credentials are configured.
          </p>
        </Panel>
      </div>
    </div>
  );
}
