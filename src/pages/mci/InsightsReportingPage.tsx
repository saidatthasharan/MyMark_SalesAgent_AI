import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { useMci } from '../../context/MciContext';
import {
  Button,
  INPUT_CLASS,
  Panel,
  SectionHeader,
} from '../../components/ui/Primitives';

function triggerCsvDownload(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function InsightsReportingPage() {
  const { workspace, pushToast } = useMci();
  const [industryFilter, setIndustryFilter] = useState('ALL');
  const [accountFilter, setAccountFilter] = useState('ALL');

  const report = useMemo(() => {
    if (!workspace) return null;
    const accounts = workspace.accounts.filter((a) => {
      if (industryFilter !== 'ALL' && a.industry !== industryFilter) return false;
      if (accountFilter !== 'ALL' && a.id !== accountFilter) return false;
      return true;
    });
    const accIds = new Set(accounts.map((a) => a.id));
    const interactions = workspace.interactions.filter((i) => accIds.has(i.accountId));
    const issues = workspace.issues.filter((i) => accIds.has(i.accountId));
    const commitments = workspace.commitments.filter((c) => accIds.has(c.accountId));

    // Channel volume
    const channelMap = new Map<string, number>();
    for (const item of interactions) {
      channelMap.set(item.channel, (channelMap.get(item.channel) ?? 0) + 1);
    }
    const channelVolume = Array.from(channelMap.entries())
      .map(([channel, count]) => ({ channel, count }))
      .sort((a, b) => b.count - a.count);

    // Issue status funnel
    const statusOrder = ['New', 'Acknowledged', 'In Progress', 'Pending Customer', 'Escalated', 'Resolved', 'Closed'];
    const issueStatusData = statusOrder
      .map((st) => ({
        status: st,
        count: issues.filter((i) => i.status === st).length,
      }))
      .filter((d) => d.count > 0);

    // Top pain points / topics
    const topicMap = new Map<string, number>();
    for (const inter of interactions) {
      for (const topic of inter.analysis.keyTopics) {
        topicMap.set(topic, (topicMap.get(topic) ?? 0) + 1);
      }
    }
    const topTopics = Array.from(topicMap.entries())
      .map(([topic, mentions]) => ({ topic, mentions }))
      .sort((a, b) => b.mentions - a.mentions)
      .slice(0, 8);

    // Team performance by owner
    const teamPerformance = workspace.users.map((u) => {
      const ownedAccs = accounts.filter((a) => a.ownerId === u.id);
      const ownedIssues = issues.filter((i) => i.ownerId === u.id);
      const resolvedIssues = ownedIssues.filter(
        (i) => i.status === 'Resolved' || i.status === 'Closed'
      );
      const ownedCommitments = commitments.filter((c) => c.ownerName === u.name);
      const completedCommitments = ownedCommitments.filter((c) => c.status === 'Completed');
      const overdueCommitments = ownedCommitments.filter((c) => c.status === 'Overdue');
      const avgHealth =
        ownedAccs.length > 0
          ? Math.round(
              ownedAccs.reduce(
                (s, a) => s + (workspace.healthByAccount[a.id]?.overallScore ?? 70),
                0
              ) / ownedAccs.length
            )
          : null;

      return {
        user: u,
        accountCount: ownedAccs.length,
        avgHealth,
        openIssues: ownedIssues.length - resolvedIssues.length,
        resolvedIssues: resolvedIssues.length,
        commitmentsCompleted: completedCommitments.length,
        commitmentsOverdue: overdueCommitments.length,
      };
    });

    // Industry health comparison
    const indMap = new Map<string, number[]>();
    for (const a of accounts) {
      const score = workspace.healthByAccount[a.id]?.overallScore;
      if (typeof score === 'number') {
        const list = indMap.get(a.industry) ?? [];
        list.push(score);
        indMap.set(a.industry, list);
      }
    }
    const industryHealth = Array.from(indMap.entries())
      .map(([industry, scores]) => ({
        industry: industry.length > 22 ? `${industry.slice(0, 20)}…` : industry,
        avgHealth: Math.round(scores.reduce((s, v) => s + v, 0) / scores.length),
        accounts: scores.length,
      }))
      .sort((a, b) => a.avgHealth - b.avgHealth);

    return {
      accounts,
      interactions,
      issues,
      commitments,
      channelVolume,
      issueStatusData,
      topTopics,
      teamPerformance,
      industryHealth,
    };
  }, [workspace, industryFilter, accountFilter]);

  if (!workspace || !report) return null;
  const term = workspace.config.terminology;
  const industries = Array.from(new Set(workspace.accounts.map((a) => a.industry))).sort();

  const exportAccountsCsv = () => {
    triggerCsvDownload(
      'mymark-accounts-health-report.csv',
      ['Account', 'Industry', 'Segment', 'Owner', 'Stage', 'Health Score', 'Health Category'],
      report.accounts.map((a) => {
        const h = workspace.healthByAccount[a.id];
        return [
          a.name,
          a.industry,
          a.segment,
          a.ownerName,
          a.relationshipStatus,
          h?.overallScore ?? '',
          h?.category ?? '',
        ];
      })
    );
    pushToast('success', 'Exported Accounts & Health CSV report.');
  };

  const exportIssuesCsv = () => {
    triggerCsvDownload(
      'mymark-issues-report.csv',
      ['Issue ID', 'Account', 'Title', 'Category', 'Severity', 'Status', 'Owner', 'Target Date'],
      report.issues.map((i) => [
        i.id,
        workspace.accounts.find((a) => a.id === i.accountId)?.name ?? i.accountId,
        i.title,
        i.category,
        i.severity,
        i.status,
        i.ownerName,
        i.targetResolutionDate,
      ])
    );
    pushToast('success', 'Exported Issues CSV report.');
  };

  const exportCommitmentsCsv = () => {
    triggerCsvDownload(
      'mymark-commitments-report.csv',
      ['ID', 'Account', 'Description', 'Owner', 'Party', 'Due Date', 'Status'],
      report.commitments.map((c) => [
        c.id,
        workspace.accounts.find((a) => a.id === c.accountId)?.name ?? c.accountId,
        c.description,
        c.ownerName,
        c.ownerParty,
        c.dueDate,
        c.status,
      ])
    );
    pushToast('success', 'Exported Commitments CSV report.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Insights &amp; Executive Reporting
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Cross-industry operational telemetry, recurring pain-point themes, team execution
            metrics, and clean CSV exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className={`${INPUT_CLASS} w-auto text-xs py-1.5`}
          >
            <option value="ALL">All Industries</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className={`${INPUT_CLASS} w-auto text-xs py-1.5`}
          >
            <option value="ALL">All {term.accountPlural}</option>
            {workspace.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={exportAccountsCsv}>
            <Download className="w-3.5 h-3.5" />
            Accounts CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={exportIssuesCsv}>
            <Download className="w-3.5 h-3.5" />
            Issues CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={exportCommitmentsCsv}>
            <Download className="w-3.5 h-3.5" />
            Commitments CSV
          </Button>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <SectionHeader
            title="Average Health Score by Industry"
            description="Portfolio comparison across active customer verticals"
          />
          <div className="p-5 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={report.industryHealth}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="industry" width={145} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="avgHealth" radius={[0, 4, 4, 0]} maxBarSize={20}>
                  {report.industryHealth.map((d) => (
                    <Cell
                      key={d.industry}
                      fill={d.avgHealth >= 75 ? '#059669' : d.avgHealth >= 55 ? '#D97706' : '#DC2626'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel>
          <SectionHeader
            title={`${term.interactionSingular} Volume by Channel`}
            description="Distribution of ingested transcripts, emails, calls, and support threads"
          />
          <div className="p-5 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.channelVolume} margin={{ top: 8, right: 16, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="channel"
                  angle={-15}
                  textAnchor="end"
                  height={48}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel>
          <SectionHeader
            title={`${term.issueSingular} Resolution Funnel`}
            description="Current distribution across configured workflow statuses"
          />
          <div className="p-5 h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.issueStatusData} margin={{ top: 8, right: 16, left: -12, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#334155" radius={[4, 4, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel>
          <SectionHeader
            title="Top Recurring Customer Topics & Pain Themes"
            description="Most frequent topics extracted across customer interactions"
          />
          <div className="p-5">
            <div className="divide-y divide-slate-100">
              {report.topTopics.map((t) => (
                <div key={t.topic} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <span className="font-medium text-slate-800">{t.topic}</span>
                  <div className="flex items-center gap-3">
                    <div className="w-28 h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-700"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((t.mentions / (report.topTopics[0]?.mentions || 1)) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="font-mono tabular-nums text-slate-600 w-10 text-right">
                      {t.mentions}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      {/* Team Execution Table */}
      <Panel className="overflow-hidden">
        <SectionHeader
          title="Team Ownership & Execution Summary"
          description="Account health, issue resolution, and commitment fulfillment by team owner"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-4">Team Member</th>
                <th className="py-2.5 px-4">Role &amp; Department</th>
                <th className="py-2.5 px-4 text-right">{term.accountPlural}</th>
                <th className="py-2.5 px-4 text-right">Avg Health</th>
                <th className="py-2.5 px-4 text-right">Open {term.issuePlural}</th>
                <th className="py-2.5 px-4 text-right">Resolved</th>
                <th className="py-2.5 px-4 text-right">Commitments Done</th>
                <th className="py-2.5 px-4 text-right">Overdue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {report.teamPerformance.map((row) => (
                <tr key={row.user.id}>
                  <td className="py-3 px-4 font-medium text-slate-900">{row.user.name}</td>
                  <td className="py-3 px-4 text-slate-600">
                    {row.user.role} · {row.user.department}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{row.accountCount}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {row.avgHealth !== null ? `${row.avgHealth}/100` : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{row.openIssues}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {row.resolvedIssues}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {row.commitmentsCompleted}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono tabular-nums ${
                      row.commitmentsOverdue > 0 ? 'text-red-700 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {row.commitmentsOverdue}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
