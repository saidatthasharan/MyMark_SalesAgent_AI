import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, MessageSquarePlus, Sparkles } from 'lucide-react';
import { MultiIndustryScenario, useCi } from '../../context/CiContext';
import {
  Banner,
  Button,
  EmptyState,
  HelpTooltip,
  MetricTile,
  Panel,
  SectionHeader,
  StatusText,
  formatShortDate,
} from '../../components/ui/Primitives';
import {
  CONTEXTUAL_HELP,
  getBusinessConversationStatus,
  getChannelLabel,
  getPrimaryConcernSummary,
  getPriorityMeta,
  getSentimentMeta,
  isConversationNeedingReview,
} from '../../lib/businessLabels';

interface NextStepItem {
  id: string;
  title: string;
  reason: string;
  urgency: 'error' | 'warn' | 'accent';
  ctaLabel: string;
  onAction: () => void;
}

export function CiOverviewPage() {
  const {
    workspace,
    busyAction,
    activeRole,
    activeTenantId,
    setActiveModule,
    openConversation,
    navigateToInbox,
    navigateToActions,
    loadMultiIndustryDemo,
    loadTeluguDemoScenario,
    loadShowcasePack,
  } = useCi();

  const metrics = useMemo(() => {
    const interactions = workspace?.interactions ?? [];
    const analyses = workspace?.analyses ?? {};
    const actions = workspace?.actions ?? [];

    const analysedCount = Object.keys(analyses).length;
    const reviewRequiredCount = interactions.filter((i) => isConversationNeedingReview(i)).length;
    const urgentCount = interactions.filter((i) => {
      const u = analyses[i.interactionId]?.urgency;
      return u === 'urgent' || u === 'high';
    }).length;
    const negativeCount = interactions.filter(
      (i) => analyses[i.interactionId]?.sentiment.label === 'negative'
    ).length;
    const pendingApprovals = actions.filter(
      (a) => a.status === 'proposed' && a.requiresApproval
    ).length;
    const resolveIqRecommended = actions.filter(
      (a) => a.handoffCategory === 'resolveiq_issue_handoff' && a.status !== 'rejected'
    ).length;

    return {
      totalInteractions: interactions.length,
      analysedCount,
      reviewRequiredCount,
      urgentCount,
      negativeCount,
      pendingApprovals,
      resolveIqRecommended,
    };
  }, [workspace]);

  const nextSteps = useMemo<NextStepItem[]>(() => {
    if (!workspace) return [];
    const items: NextStepItem[] = [];
    const { interactions, analyses, actions } = workspace;

    const pendingActions = actions.filter((a) => a.status === 'proposed' && a.requiresApproval);
    if (pendingActions.length > 0) {
      items.push({
        id: 'pending_approvals',
        title: `Review ${pendingActions.length} recommended action${pendingActions.length === 1 ? '' : 's'} waiting for approval`,
        reason:
          'Nothing is sent to MyMark CRM or MyMark ResolveIQ until an authorised team member confirms it.',
        urgency: 'warn',
        ctaLabel: 'Review approvals',
        onAction: () => navigateToActions('pending_approval'),
      });
    }

    const unmatched = interactions.find((i) => i.correlation.status !== 'matched_verified_id');
    if (unmatched) {
      const name = unmatched.identityClaims.claimedName || unmatched.externalInteractionId;
      items.push({
        id: `match_${unmatched.interactionId}`,
        title: `Confirm customer record for ${name}`,
        reason:
          unmatched.correlation.status === 'ambiguous_multiple_matches'
            ? 'More than one customer matched this name. Verify the right account before syncing.'
            : 'No verified customer reference was found on this conversation yet.',
        urgency: 'error',
        ctaLabel: 'Check conversation',
        onAction: () => openConversation(unmatched.interactionId),
      });
    }

    const negativeConv = interactions.find(
      (i) =>
        analyses[i.interactionId]?.sentiment.label === 'negative' &&
        i.reviewStatus !== 'reviewed'
    );
    if (negativeConv) {
      const analysis = analyses[negativeConv.interactionId];
      items.push({
        id: `neg_${negativeConv.interactionId}`,
        title: `Follow up on negative feedback from ${negativeConv.correlation.crmRecord?.fullName || negativeConv.identityClaims.claimedName || negativeConv.externalInteractionId}`,
        reason:
          analysis?.painPoints[0]?.text ||
          'The customer expressed dissatisfaction that may need timely team outreach.',
        urgency: 'error',
        ctaLabel: 'Open insights',
        onAction: () => openConversation(negativeConv.interactionId),
      });
    }

    const ruleConflictConv = interactions.find(
      (i) =>
        analyses[i.interactionId]?.policyEvaluation.conflicts.length ||
        analyses[i.interactionId]?.policyEvaluation.policyGapDetected
    );
    if (ruleConflictConv) {
      items.push({
        id: `rule_${ruleConflictConv.interactionId}`,
        title: `Check business rule guidance for ${ruleConflictConv.externalInteractionId}`,
        reason:
          'A business rule conflict or missing guideline was flagged during analysis and needs human judgement.',
        urgency: 'accent',
        ctaLabel: 'Inspect guidance',
        onAction: () => openConversation(ruleConflictConv.interactionId),
      });
    }

    return items.slice(0, 4);
  }, [workspace, navigateToActions, openConversation]);

  const recentConversations = useMemo(
    () => (workspace?.interactions ?? []).slice(0, 6),
    [workspace]
  );

  const commonConcerns = useMemo(
    () => (workspace?.customerPulse.emergingConcerns ?? []).slice(0, 5),
    [workspace]
  );

  const recentActivity = useMemo(
    () => (workspace?.auditLogs ?? []).slice(0, 5),
    [workspace]
  );

  if (!workspace) return null;

  const sampleButtons: { id: MultiIndustryScenario; label: string }[] = [
    { id: 'enterprise_saas', label: 'Enterprise SaaS' },
    { id: 'healthcare', label: 'Healthcare' },
    { id: 'logistics', label: 'Logistics' },
  ];

  const hasHighPriority = workspace.interactions.some(
    (i) => workspace.analyses[i.interactionId]?.urgency === 'urgent'
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Customer Conversation Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Understand customer conversations, identify important issues and take informed action.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="primary" size="sm" onClick={() => navigateToInbox()}>
            <MessageSquarePlus className="w-3.5 h-3.5" />
            Add a conversation
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigateToActions('pending_approval')}>
            Recommended actions
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Sandbox disclosure kept concise and business-readable */}
      {workspace.principal.authMode === 'sandbox_preview' && (
        <Banner
          tone="info"
          title="Practice Workspace"
          message="You are viewing a safe sandbox workspace. Sample actions are tested locally and will not update live customer systems."
        />
      )}

      {/* 6 Clickable Business KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MetricTile
          label="Conversations analysed"
          value={metrics.analysedCount}
          subtext={
            metrics.totalInteractions > 0
              ? `Out of ${metrics.totalInteractions} received conversation${metrics.totalInteractions === 1 ? '' : 's'} — click to view all`
              : 'Click to add or review customer conversations'
          }
          tone="neutral"
          onClick={() => navigateToInbox({ status: 'all' })}
        />
        <MetricTile
          label="Conversations requiring review"
          value={metrics.reviewRequiredCount}
          subtext="Needs customer match confirmation or team check"
          tone={metrics.reviewRequiredCount > 0 ? 'warn' : 'ok'}
          onClick={() => navigateToInbox({ status: 'review_required' })}
        />
        <MetricTile
          label="Important customer concerns"
          value={metrics.urgentCount}
          subtext="Urgent or high-priority issues raised by customers"
          tone={metrics.urgentCount > 0 ? 'error' : 'neutral'}
          onClick={() => navigateToInbox({ priority: hasHighPriority ? 'urgent' : 'high' })}
        />
        <MetricTile
          label="Negative customer feedback"
          value={metrics.negativeCount}
          subtext="Conversations where the customer expressed frustration"
          tone={metrics.negativeCount > 0 ? 'error' : 'ok'}
          onClick={() => navigateToInbox({ sentiment: 'negative' })}
        />
        <MetricTile
          label="Pending approvals"
          value={metrics.pendingApprovals}
          subtext="Suggested next steps waiting for manager approval"
          tone={metrics.pendingApprovals > 0 ? 'warn' : 'ok'}
          onClick={() => navigateToActions('pending_approval')}
        />
        <MetricTile
          label="Issues recommended for resolution"
          value={metrics.resolveIqRecommended}
          subtext="Items suggested to send to MyMark ResolveIQ"
          tone="accent"
          onClick={() => navigateToActions('resolveiq_issue_handoff')}
        />
      </div>

      {/* Recommended Next Steps */}
      <Panel>
        <SectionHeader
          title="Recommended Next Steps"
          description="What needs your attention right now and why it matters."
          action={
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                loading={busyAction === 'demo_showcase_pack'}
                disabled={activeTenantId !== 'tenant_mymark_sandbox' || (activeRole !== 'tenant_admin' && activeRole !== 'ops_manager')}
                onClick={() => void loadShowcasePack()}
              >
                Load Showcase Pack
              </Button>
              <HelpTooltip
                label="Recommended next steps"
                explanation={CONTEXTUAL_HELP.recommendedAction}
              />
            </div>
          }
        />
        {nextSteps.length === 0 ? (
          workspace.interactions.length === 0 ? (
            <EmptyState
              title="Ready to analyse your first customer conversation"
              description="Try a realistic industry example below or add your own completed call, meeting, email or chat transcript to see instant insights."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {sampleButtons.map((s) => (
                    <Button
                      key={s.id}
                      variant="secondary"
                      size="sm"
                      loading={busyAction === `demo_${s.id}`}
                      onClick={() => void loadMultiIndustryDemo(s.id)}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Try {s.label} example
                    </Button>
                  ))}
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busyAction === 'demo_te'}
                    onClick={() => void loadTeluguDemoScenario()}
                  >
                    Try Multilingual example
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => navigateToInbox()}>
                    Add your own
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="px-5 py-6 flex items-center gap-3 text-xs text-slate-600">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>
                You are all caught up. Every analysed conversation has been reviewed and no
                approvals are waiting.
              </span>
            </div>
          )
        ) : (
          <div className="divide-y divide-slate-200/80">
            {nextSteps.map((step) => (
              <div
                key={step.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <StatusText
                      tone={step.urgency}
                      label={
                        step.urgency === 'error'
                          ? 'Needs attention'
                          : step.urgency === 'warn'
                            ? 'Approval needed'
                            : 'Suggested check'
                      }
                    />
                    <span className="text-sm font-medium text-slate-900">{step.title}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{step.reason}</p>
                </div>
                <Button variant="secondary" size="sm" onClick={step.onAction}>
                  {step.ctaLabel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Recent Conversations + Common Concerns & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-7">
          <SectionHeader
            title="Recent Customer Conversations"
            description="Click any conversation to read the full plain-English summary and recommended next steps."
            action={
              <Button variant="ghost" size="sm" onClick={() => navigateToInbox()}>
                View all
              </Button>
            }
          />
          {recentConversations.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500">
              No conversations analysed yet. Load a sample above or add a conversation to begin.
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80">
              {recentConversations.map((item) => {
                const analysis = workspace.analyses[item.interactionId];
                const status = getBusinessConversationStatus(item);
                const sentiment = analysis ? getSentimentMeta(analysis.sentiment.label) : null;
                const priority = analysis ? getPriorityMeta(analysis.urgency) : null;
                const customerLabel =
                  item.correlation.crmRecord?.fullName ||
                  item.identityClaims.claimedName ||
                  item.externalInteractionId;

                return (
                  <button
                    key={item.interactionId}
                    type="button"
                    onClick={() => openConversation(item.interactionId)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {customerLabel}
                        </span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-500 truncate">
                          {getChannelLabel(item.channel)}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                        {formatShortDate(item.ingestedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {getPrimaryConcernSummary(item, analysis)}
                    </p>
                    <div className="flex items-center gap-2.5 flex-wrap text-xs pt-0.5">
                      <StatusText tone={status.tone} label={status.label} />
                      {sentiment && (
                        <>
                          <span className="text-slate-300">·</span>
                          <StatusText tone={sentiment.tone} label={`${sentiment.label} feedback`} />
                        </>
                      )}
                      {priority && (
                        <>
                          <span className="text-slate-300">·</span>
                          <StatusText tone={priority.tone} label={`${priority.label} priority`} />
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>

        <div className="lg:col-span-5 space-y-5">
          <Panel>
            <SectionHeader
              title="Common Customer Concerns"
              description="Recurring topics customers are raising most frequently."
              action={
                <Button variant="ghost" size="sm" onClick={() => setActiveModule('pulse')}>
                  See trends
                </Button>
              }
            />
            {commonConcerns.length === 0 ? (
              <div className="px-5 py-6 text-xs text-slate-500">
                Recurring concerns appear automatically once conversations are analysed.
              </div>
            ) : (
              <div className="divide-y divide-slate-200/80">
                {commonConcerns.map((concern, idx) => (
                  <div
                    key={`${concern.concern}_${idx}`}
                    className="px-5 py-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-800 leading-snug">
                        {concern.concern}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{concern.category}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                      {concern.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel>
            <SectionHeader
              title="Recent Activity"
              description="Latest updates across your workspace."
              action={
                <Button variant="ghost" size="sm" onClick={() => setActiveModule('settings')}>
                  Full history
                </Button>
              }
            />
            {recentActivity.length === 0 ? (
              <div className="px-5 py-6 text-xs text-slate-500">No recent activity recorded yet.</div>
            ) : (
              <div className="divide-y divide-slate-200/80">
                {recentActivity.map((log) => (
                  <div key={log.auditId} className="px-5 py-3 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-900 truncate">
                        {log.actorEmail}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                        {formatShortDate(log.timestamp)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{log.details}</p>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Quick Sample Scenarios Strip (always accessible when workspace already has items) */}
      {workspace.interactions.length > 0 && (
        <Panel className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-900">Explore another sample conversation</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Test how MyMark summarises calls, meetings and multilingual conversations across industries.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {sampleButtons.map((s) => (
              <Button
                key={s.id}
                variant="secondary"
                size="sm"
                loading={busyAction === `demo_${s.id}`}
                onClick={() => void loadMultiIndustryDemo(s.id)}
              >
                {s.label}
              </Button>
            ))}
            <Button
              variant="secondary"
              size="sm"
              loading={busyAction === 'demo_te'}
              onClick={() => void loadTeluguDemoScenario()}
            >
              Multilingual (Telugu + English)
            </Button>
          </div>
        </Panel>
      )}
    </div>
  );
}
