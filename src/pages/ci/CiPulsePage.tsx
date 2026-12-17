import React, { useMemo } from 'react';
import { useCi } from '../../context/CiContext';
import {
  Banner,
  Button,
  EmptyState,
  HelpTooltip,
  MetricTile,
  Panel,
  SectionHeader,
  StatusText,
  formatLabel,
} from '../../components/ui/Primitives';
import {
  CONTEXTUAL_HELP,
  getLanguageDisplayName,
  getSentimentMeta,
} from '../../lib/businessLabels';

export function CiPulsePage() {
  const { workspace, navigateToInbox } = useCi();

  const summary = useMemo(() => {
    const pulse = workspace?.customerPulse;
    if (!pulse) return null;
    const negativeCount =
      pulse.sentimentDistribution.find((s) => s.label === 'negative')?.count ?? 0;
    const positiveCount =
      pulse.sentimentDistribution.find((s) => s.label === 'positive')?.count ?? 0;
    return {
      negativeCount,
      positiveCount,
      maxSentimentCount: Math.max(1, ...pulse.sentimentDistribution.map((s) => s.count)),
    };
  }, [workspace]);

  if (!workspace || !summary) return null;
  const pulse = workspace.customerPulse;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Customer Feedback Trends
            </h1>
            <HelpTooltip
              label="Customer feedback trends"
              explanation={CONTEXTUAL_HELP.feedbackTrends}
            />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Understand recurring customer concerns, positive vs negative feedback, and emerging
            themes across analysed conversations.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigateToInbox()}>
          Browse conversations
        </Button>
      </div>

      {/* Honest Small-Sample Notice */}
      {pulse.sampleSize > 0 && !pulse.sufficientCohort && (
        <Banner
          tone="warn"
          title="Early trend data"
          message={`These counts reflect ${pulse.sampleSize} analysed conversation${pulse.sampleSize === 1 ? '' : 's'} so far. Percentage comparisons become reliable once at least ${pulse.minCohortSize} conversations are analysed.`}
        />
      )}

      {/* Top Business KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Analysed conversations"
          value={pulse.sampleSize}
          subtext={`Out of ${pulse.totalIngestedDenominator} received`}
          tone="neutral"
          onClick={() => navigateToInbox()}
        />
        <MetricTile
          label="Positive feedback"
          value={summary.positiveCount}
          subtext="Conversations with satisfied tone"
          tone="ok"
          onClick={() => navigateToInbox({ sentiment: 'positive' })}
        />
        <MetricTile
          label="Negative feedback"
          value={summary.negativeCount}
          subtext="Conversations citing frustration or issues"
          tone={summary.negativeCount > 0 ? 'error' : 'ok'}
          onClick={() => navigateToInbox({ sentiment: 'negative' })}
        />
        <MetricTile
          label="Missed commitments"
          value={pulse.missedCommitmentsCount}
          subtext={`${pulse.policyGapCount} conversation${pulse.policyGapCount === 1 ? '' : 's'} had missing business rules`}
          tone={pulse.missedCommitmentsCount > 0 ? 'warn' : 'ok'}
        />
      </div>

      {pulse.sampleSize === 0 ? (
        <Panel>
          <EmptyState
            title="No feedback trends to show yet"
            description="Once customer conversations are added and analysed, recurring concerns, sentiment breakdowns and team friction points will appear here automatically."
            action={
              <Button variant="primary" size="sm" onClick={() => navigateToInbox()}>
                Add a customer conversation
              </Button>
            }
          />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Positive vs Negative Sentiment Breakdown */}
            <Panel className="lg:col-span-6">
              <SectionHeader
                title="Positive vs Negative Feedback"
                description="How customers felt across analysed conversations."
                action={
                  <HelpTooltip label="Customer sentiment" explanation={CONTEXTUAL_HELP.sentiment} />
                }
              />
              <div className="p-5 space-y-4">
                {pulse.sentimentDistribution.map((row) => {
                  const meta = getSentimentMeta(row.label);
                  const pct = Math.round((row.count / summary.maxSentimentCount) * 100);
                  const barTone =
                    row.label === 'positive'
                      ? 'bg-emerald-600'
                      : row.label === 'negative'
                        ? 'bg-red-600'
                        : row.label === 'mixed'
                          ? 'bg-amber-500'
                          : 'bg-slate-400';

                  return (
                    <button
                      key={row.label}
                      type="button"
                      onClick={() => navigateToInbox({ sentiment: row.label })}
                      className="w-full text-left space-y-1.5 group cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <StatusText tone={meta.tone} label={meta.label} />
                        <span className="font-mono text-slate-700 tabular-nums group-hover:text-blue-700">
                          {row.count} conversation{row.count === 1 ? '' : 's'}
                          {pulse.sufficientCohort ? ` (${row.sharePct}%)` : ''}
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-sm overflow-hidden">
                        <div
                          className={`h-full ${barTone} transition-all`}
                          style={{ width: `${row.count > 0 ? Math.max(6, pct) : 0}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </Panel>

            {/* Most Frequently Raised Concerns */}
            <Panel className="lg:col-span-6">
              <SectionHeader
                title="Most Frequently Raised Concerns"
                description="Recurring topics and issues customers mention most often."
              />
              {pulse.emergingConcerns.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-500">
                  No recurring concerns identified yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-200/80">
                  {pulse.emergingConcerns.map((item, idx) => (
                    <div
                      key={`${item.concern}_${idx}`}
                      className="px-5 py-3.5 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 leading-snug">
                          {item.concern}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{item.category}</p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Recurring Complaints & Customer Requests */}
            <Panel className="lg:col-span-6">
              <SectionHeader
                title="Top Customer Request Categories"
                description="What customers are reaching out about across your business."
              />
              {pulse.topRequirements.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-500">No topic trends recorded yet.</div>
              ) : (
                <div className="divide-y divide-slate-200/80">
                  {pulse.topRequirements.map((req) => (
                    <div
                      key={req.category}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="font-medium text-slate-800">{formatLabel(req.category)}</span>
                      <span className="font-mono text-slate-700 tabular-nums">
                        {req.count}
                        {pulse.sufficientCohort ? ` (${req.sharePct}%)` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            {/* Teams Seeing Customer Friction */}
            <Panel className="lg:col-span-6">
              <SectionHeader
                title="Teams & Departments Seeing Friction"
                description="Where unresolved customer concerns or overdue targets are concentrated."
              />
              {pulse.departmentFriction.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-500">
                  No unresolved team bottlenecks recorded so far.
                </div>
              ) : (
                <div className="divide-y divide-slate-200/80">
                  {pulse.departmentFriction.map((dept) => (
                    <div
                      key={dept.department}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="font-medium text-slate-900">{dept.department}</span>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-slate-600">{dept.openOrUnresolved} open</span>
                        {dept.slaBreaches > 0 && (
                          <StatusText
                            tone="error"
                            label={`${dept.slaBreaches} overdue`}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {/* Languages & Conversation Sources */}
          <Panel>
            <SectionHeader
              title="Languages & Sources Represented"
              description="Where analysed customer conversations came from and which languages customers used."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200/80">
              <div className="p-5 space-y-2.5">
                <p className="text-xs font-semibold text-slate-900">Customer languages</p>
                {pulse.languageDistribution.length === 0 ? (
                  <p className="text-xs text-slate-500">No language data yet.</p>
                ) : (
                  <div className="space-y-2">
                    {pulse.languageDistribution.map((lang, idx) => (
                      <div
                        key={`${lang.language}_${idx}`}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-700">
                          {getLanguageDisplayName(lang.language)}
                          {lang.style !== 'english' && lang.style !== 'native_script'
                            ? ` (${formatLabel(lang.style)})`
                            : ''}
                        </span>
                        <span className="font-mono text-slate-900 tabular-nums">{lang.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 space-y-2.5">
                <p className="text-xs font-semibold text-slate-900">Conversation sources</p>
                {pulse.sourceCoverage.length === 0 ? (
                  <p className="text-xs text-slate-500">No source channels recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {pulse.sourceCoverage.map((src) => (
                      <div
                        key={src.provider}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-700">{src.provider}</span>
                        <span className="font-mono text-slate-900 tabular-nums">{src.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Panel>

          <p className="text-[11px] text-slate-500">
            Note: Customer Feedback Trends summarises patterns observed inside analysed
            conversations. Overall account health and commercial history remain managed in MyMark
            CRM.
          </p>
        </>
      )}
    </div>
  );
}
