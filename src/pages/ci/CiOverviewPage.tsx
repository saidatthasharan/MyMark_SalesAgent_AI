import React from 'react';
import { ArrowRight, Play, ShieldAlert, Sparkles } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import {
  Banner,
  Button,
  EmptyState,
  formatLabel,
  formatShortDate,
  MetricTile,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

export function CiOverviewPage() {
  const {
    workspace,
    busyAction,
    loadMultiIndustryDemo,
    setActiveModule,
    setSelectedInteractionId,
  } = useCi();

  const interactions = workspace?.interactions || [];
  const analysesMap = workspace?.analyses || {};
  const analyses = Object.values(analysesMap);
  const actions = workspace?.actions || [];
  const handoffs = workspace?.handoffs || [];

  const pendingApprovals = actions.filter((a) => a.status === 'proposed' && a.requiresApproval);
  const needsHumanReview = interactions.filter(
    (i) => i.processingStatus === 'needs_review' || i.correlation.status !== 'matched_verified_id'
  );
  const policyExceptions = analyses.filter(
    (a) =>
      a.policyEvaluation.policyGapDetected ||
      a.policyEvaluation.conflicts.length > 0 ||
      a.policyEvaluation.slaBreachedConfirmed
  );

  const sentimentSummary = workspace?.customerPulse.sentimentDistribution || [];

  return (
    <div className="space-y-6">
      {/* Storage & Ecosystem Boundary Disclosure */}
      {workspace?.storageStatus && (
        <Banner
          tone="info"
          title="MyMark Conversation Intelligence · Ecosystem Intelligence Layer"
          message={`Active industry blueprint: ${workspace.tenantConfig.industryDomain}. ${workspace.storageStatus.disclosure}`}
          action={
            <Button variant="secondary" size="sm" onClick={() => setActiveModule('settings')}>
              Configure Organization
            </Button>
          }
        />
      )}

      {/* Multi-Industry Live Ingestion & Analysis Triggers */}
      <Panel className="p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-lg font-bold text-slate-900">
              Turn Customer Conversations Into Evidence-Backed Intelligence
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Ingest completed interactions across voice, meetings, email, chat, or webhooks. Run
              multilingual analysis, verify citations against CRM/ERP context, and orchestrate
              approval-gated handoffs to MyMark CRM and MyMark ResolveIQ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              loading={busyAction === 'demo_enterprise_saas'}
              onClick={() => void loadMultiIndustryDemo('enterprise_saas')}
            >
              <Play className="w-3.5 h-3.5" />
              Enterprise SaaS Demo
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={busyAction === 'demo_healthcare'}
              onClick={() => void loadMultiIndustryDemo('healthcare')}
            >
              Healthcare Demo
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={busyAction === 'demo_logistics'}
              onClick={() => void loadMultiIndustryDemo('logistics')}
            >
              Logistics Demo
            </Button>
          </div>
        </div>
      </Panel>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Interactions Processed"
          value={interactions.length}
          subtext={`${analyses.length} analysed · ${interactions.reduce((s, i) => s + i.totalPiiRedactions, 0)} PII token(s) redacted`}
          onClick={() => setActiveModule('inbox')}
        />
        <MetricTile
          label="Pending Approvals"
          value={pendingApprovals.length}
          tone={pendingApprovals.length > 0 ? 'warn' : 'ok'}
          subtext="CRM activity & ResolveIQ handoffs awaiting sign-off"
          onClick={() => setActiveModule('actions')}
        />
        <MetricTile
          label="Needs Human Review"
          value={needsHumanReview.length}
          tone={needsHumanReview.length > 0 ? 'warn' : 'neutral'}
          subtext="Ambiguous identity, unknown category, or triage queue"
          onClick={() => setActiveModule('inbox')}
        />
        <MetricTile
          label="Delivered Ecosystem Handoffs"
          value={handoffs.length}
          tone={handoffs.length > 0 ? 'ok' : 'accent'}
          subtext="Traceable SBX-CRM-ACT & SBX-RIQ references"
          onClick={() => setActiveModule('actions')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Interactions */}
        <Panel className="lg:col-span-2">
          <SectionHeader
            title="Recent Completed Interactions"
            description="Select any interaction to inspect its 15-dimension intelligence brief and verified evidence citations."
            action={
              <Button variant="ghost" size="sm" onClick={() => setActiveModule('inbox')}>
                Open Inbox
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            }
          />
          {interactions.length === 0 ? (
            <EmptyState
              title="No completed interactions ingested yet"
              description="Run an Enterprise SaaS, Healthcare, or Logistics scenario above, or ingest a custom transcript in the Interaction Inbox."
              action={
                <Button variant="primary" size="sm" onClick={() => setActiveModule('inbox')}>
                  Ingest Interaction
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {interactions.slice(0, 6).map((inter) => {
                const anl = analysesMap[inter.interactionId];
                return (
                  <button
                    key={inter.interactionId}
                    type="button"
                    onClick={() => {
                      setSelectedInteractionId(inter.interactionId);
                      setActiveModule('intelligence');
                    }}
                    className="w-full px-5 py-3.5 text-left hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-900">
                          {inter.externalInteractionId}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">{formatLabel(inter.channel)}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500">
                          {inter.correlation.crmRecord?.fullName ||
                            inter.identityClaims.claimedName ||
                            'Unlinked Customer'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {anl
                          ? `${anl.brief.headline} · Sentiment: ${formatLabel(anl.sentiment.label)}`
                          : inter.segments[0]?.redactedText}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <StatusText
                        tone={
                          inter.processingStatus === 'analysed'
                            ? 'ok'
                            : inter.processingStatus === 'needs_review'
                              ? 'warn'
                              : 'neutral'
                        }
                        label={formatLabel(inter.processingStatus)}
                      />
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatShortDate(inter.ingestedAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>

        {/* Sentiment Distribution & Policy / Risk Alerts */}
        <div className="space-y-5">
          <Panel>
            <SectionHeader
              title="Sentiment Distribution"
              description="Observable sentiment strictly grounded in customer statements."
            />
            <div className="p-5 space-y-2.5 text-xs">
              {analyses.length === 0 ? (
                <p className="text-slate-500">Analyse interactions to observe sentiment breakdown.</p>
              ) : (
                sentimentSummary.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <span className="font-medium text-slate-800">{formatLabel(row.label)}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {row.count}
                      {row.sharePct !== null ? ` (${row.sharePct}%)` : ''}
                    </span>
                  </div>
                ))
              )}
            </div>
          </Panel>

          <Panel>
            <SectionHeader
              title="Policy & Governance Exceptions"
              description="Confirmed SLA breaches, policy gaps, or unresolved conflicts."
            />
            <div className="p-5 space-y-2.5 text-xs">
              {policyExceptions.length === 0 ? (
                <p className="text-slate-500 flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  No policy gaps, conflicts, or SLA breaches flagged.
                </p>
              ) : (
                policyExceptions.slice(0, 4).map((anl) => (
                  <button
                    key={anl.analysisId}
                    type="button"
                    onClick={() => {
                      setSelectedInteractionId(anl.interactionId);
                      setActiveModule('intelligence');
                    }}
                    className="w-full text-left py-2 border-b border-slate-100 last:border-0 hover:text-blue-700 cursor-pointer"
                  >
                    <div className="flex items-start gap-2">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{anl.brief.headline}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {anl.policyEvaluation.slaBreachedConfirmed
                            ? 'Verified SLA Breach'
                            : anl.policyEvaluation.policyGapDetected
                              ? 'Policy Gap — Human Review Required'
                              : `${anl.policyEvaluation.conflicts.length} Policy Conflict(s)`}
                        </p>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
