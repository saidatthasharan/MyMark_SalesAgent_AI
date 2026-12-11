import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus } from 'lucide-react';
import { useMci } from '../../context/MciContext';
import {
  Button,
  EmptyState,
  HealthScoreInline,
  INPUT_CLASS,
  MetricTile,
  Panel,
  SectionHeader,
  SentimentText,
  StatusText,
  UrgencyText,
  formatDateOnly,
  formatShortDate,
  statusToneForQualification,
} from '../../components/ui/Primitives';

export function ExecutiveOverviewPage() {
  const {
    workspace,
    navigateToAccount,
    navigateToInteraction,
    navigateToIssue,
    setActiveModule,
    openAnalyzeModal,
  } = useMci();

  const [industryFilter, setIndustryFilter] = useState<string>('ALL');
  const [segmentFilter, setSegmentFilter] = useState<string>('ALL');
  const [ownerFilter, setOwnerFilter] = useState<string>('ALL');
  const [dateWindowDays, setDateWindowDays] = useState<number>(90);

  const filteredData = useMemo(() => {
    if (!workspace) {
      return {
        accounts: [],
        interactions: [],
        issues: [],
        commitments: [],
      };
    }
    const cutoffMs = Date.now() - dateWindowDays * 24 * 60 * 60 * 1000;
    const accounts = workspace.accounts.filter((a) => {
      if (industryFilter !== 'ALL' && a.industry !== industryFilter) return false;
      if (segmentFilter !== 'ALL' && a.segment !== segmentFilter) return false;
      if (ownerFilter !== 'ALL' && a.ownerId !== ownerFilter) return false;
      return true;
    });
    const accIds = new Set(accounts.map((a) => a.id));
    const interactions = workspace.interactions.filter(
      (i) => accIds.has(i.accountId) && new Date(i.occurredAt).getTime() >= cutoffMs
    );
    const issues = workspace.issues.filter((i) => accIds.has(i.accountId));
    const commitments = workspace.commitments.filter((c) => accIds.has(c.accountId));
    return { accounts, interactions, issues, commitments };
  }, [workspace, industryFilter, segmentFilter, ownerFilter, dateWindowDays]);

  const metrics = useMemo(() => {
    if (!workspace) return null;
    const { accounts, interactions, issues, commitments } = filteredData;

    const healthSnapshots = accounts
      .map((a) => workspace.healthByAccount[a.id])
      .filter(Boolean);

    const avgHealth =
      healthSnapshots.length > 0
        ? Math.round(
            healthSnapshots.reduce((sum, h) => sum + h.overallScore, 0) / healthSnapshots.length
          )
        : 0;

    const healthyCount = healthSnapshots.filter((h) => h.category === 'Healthy').length;
    const watchlistCount = healthSnapshots.filter((h) => h.category === 'Watchlist').length;
    const atRiskCount = healthSnapshots.filter((h) => h.category === 'At Risk').length;

    const openIssues = issues.filter((i) => i.status !== 'Resolved' && i.status !== 'Closed');
    const escalatedIssues = openIssues.filter(
      (i) => i.status === 'Escalated' || i.severity === 'Critical'
    );
    const overdueCommitments = commitments.filter((c) => c.status === 'Overdue');
    const openCommitments = commitments.filter(
      (c) => c.status === 'Open' || c.status === 'In Progress' || c.status === 'Overdue'
    );

    const avgSentiment =
      interactions.length > 0
        ? Math.round(
            interactions.reduce((s, i) => s + i.analysis.sentimentScore, 0) / interactions.length
          )
        : 0;

    const healthDistChart = [
      { name: 'Healthy', count: healthyCount, color: '#059669' },
      { name: 'Watchlist', count: watchlistCount, color: '#D97706' },
      { name: 'At Risk', count: atRiskCount, color: '#DC2626' },
    ];

    // Group issues by category
    const catMap = new Map<string, number>();
    for (const iss of openIssues) {
      catMap.set(iss.category, (catMap.get(iss.category) ?? 0) + 1);
    }
    const issuesByCategory = Array.from(catMap.entries())
      .map(([category, count]) => ({
        category: category.length > 18 ? `${category.slice(0, 16)}…` : category,
        fullCategory: category,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Build chronological sentiment trend across recent interactions bucketed into 6 periods
    const sortedInts = [...interactions].sort(
      (a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()
    );
    const bucketCount = Math.min(6, Math.max(1, sortedInts.length));
    const bucketSize = Math.max(1, Math.ceil(sortedInts.length / bucketCount));
    const sentimentTrend: { period: string; score: number; volume: number }[] = [];
    for (let i = 0; i < sortedInts.length; i += bucketSize) {
      const slice = sortedInts.slice(i, i + bucketSize);
      const lastDate = slice[slice.length - 1]?.occurredAt;
      const avg = Math.round(
        slice.reduce((s, item) => s + item.analysis.sentimentScore, 0) / slice.length
      );
      sentimentTrend.push({
        period: lastDate
          ? new Date(lastDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : `P${sentimentTrend.length + 1}`,
        score: avg,
        volume: slice.length,
      });
    }

    // Account Risk Leaderboard sorted by lowest health first
    const riskLeaderboard = [...accounts]
      .map((acc) => ({
        account: acc,
        health: workspace.healthByAccount[acc.id],
        openIssueCount: openIssues.filter((i) => i.accountId === acc.id).length,
        overdueCount: overdueCommitments.filter((c) => c.accountId === acc.id).length,
      }))
      .sort((a, b) => (a.health?.overallScore ?? 100) - (b.health?.overallScore ?? 100));

    // Management insights derived directly from live data
    const topCategory = issuesByCategory[0];
    const unreviewedCount = interactions.filter((i) => !i.analysis.humanReviewed).length;
    const managementInsights: { title: string; detail: string; actionLabel: string; onAction: () => void }[] = [
      {
        title: `${atRiskCount} ${workspace.config.terminology.accountPlural} require executive risk governance`,
        detail:
          atRiskCount > 0
            ? `Lowest health observed on ${riskLeaderboard[0]?.account.name} (${riskLeaderboard[0]?.health.overallScore}/100). Review contributing health factors and open escalations.`
            : 'No accounts currently sit below the configured At-Risk threshold.',
        actionLabel: 'Open Health Intelligence',
        onAction: () => setActiveModule('health'),
      },
      {
        title: topCategory
          ? `Top active issue cluster: ${topCategory.fullCategory} (${topCategory.count} open)`
          : 'No open issue clusters in selected filter',
        detail:
          escalatedIssues.length > 0
            ? `${escalatedIssues.length} open ${workspace.config.terminology.issuePlural.toLowerCase()} are Critical or Escalated across the filtered portfolio.`
            : 'All tracked issues are progressing without critical escalation.',
        actionLabel: `Review ${workspace.config.terminology.issuePlural}`,
        onAction: () => setActiveModule('issues'),
      },
      {
        title: `${overdueCommitments.length} overdue ${workspace.config.terminology.commitmentPlural.toLowerCase()} impacting trust`,
        detail: `${openCommitments.length} active commitments are tracked across ${accounts.length} accounts, with ${unreviewedCount} interaction(s) awaiting human review.`,
        actionLabel: `Open ${workspace.config.terminology.commitmentPlural}`,
        onAction: () => setActiveModule('commitments'),
      },
    ];

    return {
      avgHealth,
      healthyCount,
      watchlistCount,
      atRiskCount,
      openIssues,
      escalatedIssues,
      overdueCommitments,
      openCommitments,
      avgSentiment,
      healthDistChart,
      issuesByCategory,
      sentimentTrend,
      riskLeaderboard,
      managementInsights,
    };
  }, [workspace, filteredData, setActiveModule]);

  if (!workspace || !metrics) return null;

  const industries = Array.from(new Set(workspace.accounts.map((a) => a.industry))).sort();
  const term = workspace.config.terminology;

  return (
    <div className="space-y-6">
      {/* Header & Executive Filter Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Executive Overview
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Live portfolio intelligence for {workspace.config.organizationName} across{' '}
            {filteredData.accounts.length} {term.accountPlural.toLowerCase()} and{' '}
            {filteredData.interactions.length} recent {term.interactionPlural.toLowerCase()}.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <select
            aria-label="Filter by date range"
            value={dateWindowDays}
            onChange={(e) => setDateWindowDays(Number(e.target.value))}
            className={`${INPUT_CLASS} text-xs py-1.5`}
          >
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>All recorded</option>
          </select>

          <select
            aria-label="Filter by industry"
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs py-1.5`}
          >
            <option value="ALL">All Industries</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by segment"
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs py-1.5`}
          >
            <option value="ALL">All Segments</option>
            {workspace.config.customerSegments.map((seg) => (
              <option key={seg} value={seg}>
                {seg}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by account owner"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs py-1.5`}
          >
            <option value="ALL">All Owners</option>
            {workspace.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 6 Derived KPI Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricTile
          label={`Monitored ${term.accountPlural}`}
          value={filteredData.accounts.length}
          subtext={`${metrics.healthyCount} Healthy · ${metrics.watchlistCount} Watchlist`}
          onClick={() => setActiveModule('accounts')}
        />
        <MetricTile
          label="Portfolio Health"
          value={`${metrics.avgHealth}/100`}
          tone={metrics.avgHealth >= 75 ? 'ok' : metrics.avgHealth >= 55 ? 'warn' : 'error'}
          subtext="Weighted explainable average"
          onClick={() => setActiveModule('health')}
        />
        <MetricTile
          label={`At-Risk ${term.accountPlural}`}
          value={metrics.atRiskCount}
          tone={metrics.atRiskCount > 0 ? 'error' : 'ok'}
          subtext={`Score below ${workspace.config.escalationThresholds.watchlistMinScore}`}
          onClick={() => setActiveModule('health')}
        />
        <MetricTile
          label={`Open ${term.issuePlural}`}
          value={metrics.openIssues.length}
          tone={metrics.escalatedIssues.length > 0 ? 'warn' : 'neutral'}
          subtext={`${metrics.escalatedIssues.length} critical / escalated`}
          onClick={() => setActiveModule('issues')}
        />
        <MetricTile
          label={`Overdue ${term.commitmentPlural}`}
          value={metrics.overdueCommitments.length}
          tone={metrics.overdueCommitments.length > 0 ? 'error' : 'ok'}
          subtext={`of ${metrics.openCommitments.length} active tracked`}
          onClick={() => setActiveModule('commitments')}
        />
        <MetricTile
          label="Avg Sentiment"
          value={`${metrics.avgSentiment >= 0 ? '+' : ''}${metrics.avgSentiment}`}
          tone={
            metrics.avgSentiment >= 15
              ? 'ok'
              : metrics.avgSentiment <= -10
                ? 'error'
                : 'neutral'
          }
          subtext={`Across ${filteredData.interactions.length} interactions`}
          onClick={() => setActiveModule('interactions')}
        />
      </div>

      {/* Analytics Visuals Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Panel className="lg:col-span-4">
          <SectionHeader
            title="Account Health Distribution"
            description="Portfolio breakdown using configured org thresholds"
          />
          <div className="p-5 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.healthDistChart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '6px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {metrics.healthDistChart.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-4">
          <SectionHeader
            title="Interaction Sentiment Trend"
            description="Chronological sentiment index (-100 to +100)"
          />
          <div className="p-5 h-[240px]">
            {metrics.sentimentTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metrics.sentimentTrend} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[-100, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '6px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#1D4ED8"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#1D4ED8' }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title="No interactions in window" description="Widen the date range to inspect sentiment trends." />
            )}
          </div>
        </Panel>

        <Panel className="lg:col-span-4">
          <SectionHeader
            title={`Open ${term.issuePlural} by Category`}
            description="Concentration of unresolved customer issues"
          />
          <div className="p-5 h-[240px]">
            {metrics.issuesByCategory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.issuesByCategory}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={115}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '6px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#334155" radius={[0, 4, 4, 0]} maxBarSize={20} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState title="Zero open issues" description="All issues in the current filter are resolved." />
            )}
          </div>
        </Panel>
      </div>

      {/* Main Operational Grids */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Account Risk Leaderboard */}
        <Panel className="xl:col-span-7 overflow-hidden">
          <SectionHeader
            title={`${term.accountSingular} Risk Leaderboard`}
            description="Ordered by lowest explainable health score — click any row to open Account 360"
            action={
              <Button variant="ghost" size="sm" onClick={() => setActiveModule('accounts')}>
                View all {term.accountPlural}
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">{term.accountSingular}</th>
                  <th className="py-2.5 px-4">Industry</th>
                  <th className="py-2.5 px-4">Health</th>
                  <th className="py-2.5 px-4 text-right">Open Issues</th>
                  <th className="py-2.5 px-4 text-right">Overdue</th>
                  <th className="py-2.5 px-4">Owner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {metrics.riskLeaderboard.slice(0, 8).map(({ account, health, openIssueCount, overdueCount }) => (
                  <tr
                    key={account.id}
                    onClick={() => navigateToAccount(account.id)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-medium text-slate-900">
                      <div>{account.name}</div>
                      <div className="text-[11px] text-slate-500 font-normal">{account.segment}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{account.industry}</td>
                    <td className="py-3 px-4">
                      {health && <HealthScoreInline score={health.overallScore} category={health.category} />}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                      {openIssueCount}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums ${
                        overdueCount > 0 ? 'text-red-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {overdueCount}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{account.ownerName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* Priority Management Insights + Actions */}
        <div className="xl:col-span-5 space-y-5">
          <Panel>
            <SectionHeader
              title="Executive Management Insights"
              description="Live signals calculated from current portfolio records"
            />
            <div className="divide-y divide-slate-100">
              {metrics.managementInsights.map((ins) => (
                <div key={ins.title} className="px-5 py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{ins.title}</p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{ins.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={ins.onAction}
                    className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {ins.actionLabel} →
                  </button>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <SectionHeader
              title="Priority Open Escalations"
              description="Highest-urgency issues requiring leadership follow-through"
              action={
                <Button variant="ghost" size="sm" onClick={() => setActiveModule('issues')}>
                  All {term.issuePlural}
                </Button>
              }
            />
            <div className="divide-y divide-slate-100">
              {metrics.escalatedIssues.slice(0, 4).map((iss) => {
                const acc = workspace.accounts.find((a) => a.id === iss.accountId);
                return (
                  <button
                    key={iss.id}
                    type="button"
                    onClick={() => navigateToIssue(iss.id)}
                    className="w-full text-left px-5 py-3 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-900 truncate">
                        <span className="font-mono text-slate-500 mr-1.5">{iss.id}</span>
                        {iss.title}
                      </span>
                      <StatusText tone={statusToneForQualification(iss.status)} label={iss.status} />
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>
                        {acc?.name} · Owner: {iss.ownerName}
                      </span>
                      <span className="font-mono tabular-nums">
                        Target {formatDateOnly(iss.targetResolutionDate)}
                      </span>
                    </div>
                  </button>
                );
              })}
              {metrics.escalatedIssues.length === 0 && (
                <div className="px-5 py-6 text-xs text-slate-500 text-center">
                  No critical or escalated issues in the current filter.
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {/* Recent Interactions Strip */}
      <Panel className="overflow-hidden">
        <SectionHeader
          title={`Recent Customer ${term.interactionPlural}`}
          description="Click any interaction to inspect structured AI intelligence, evidence quotes, and human action approvals"
          action={
            <Button variant="accent" size="sm" onClick={() => openAnalyzeModal()}>
              <Plus className="w-3.5 h-3.5" />
              Analyze {term.interactionSingular}
            </Button>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">{term.accountSingular}</th>
                <th className="py-2.5 px-4">{term.interactionSingular}</th>
                <th className="py-2.5 px-4">Channel</th>
                <th className="py-2.5 px-4">Sentiment</th>
                <th className="py-2.5 px-4">Urgency</th>
                <th className="py-2.5 px-4">Review Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredData.interactions.slice(0, 7).map((item) => {
                const acc = workspace.accounts.find((a) => a.id === item.accountId);
                return (
                  <tr
                    key={item.id}
                    onClick={() => navigateToInteraction(item.id)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(item.occurredAt)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {acc?.name ?? item.accountId}
                    </td>
                    <td className="py-3 px-4 text-slate-800 max-w-xs truncate">{item.title}</td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{item.channel}</td>
                    <td className="py-3 px-4">
                      <SentimentText
                        sentiment={item.analysis.overallSentiment}
                        score={item.analysis.sentimentScore}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <UrgencyText level={item.analysis.urgency} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusText
                        tone={item.analysis.humanReviewed ? 'ok' : 'warn'}
                        label={item.analysis.humanReviewed ? 'Reviewed' : 'Pending Review'}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
