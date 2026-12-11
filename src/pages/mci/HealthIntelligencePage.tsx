import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Info, Sliders } from 'lucide-react';
import { useMci } from '../../context/MciContext';
import {
  Button,
  HealthScoreInline,
  MetricTile,
  Panel,
  SectionHeader,
  StatusText,
  statusToneForQualification,
} from '../../components/ui/Primitives';

export function HealthIntelligencePage() {
  const { workspace, navigateToAccount, setActiveModule } = useMci();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'At Risk' | 'Watchlist' | 'Healthy'>(
    'ALL'
  );

  const rankedAccounts = useMemo(() => {
    if (!workspace) return [];
    return workspace.accounts
      .map((acc) => ({
        account: acc,
        health: workspace.healthByAccount[acc.id],
      }))
      .filter((row) => Boolean(row.health))
      .filter((row) => categoryFilter === 'ALL' || row.health.category === categoryFilter)
      .sort((a, b) => a.health.overallScore - b.health.overallScore);
  }, [workspace, categoryFilter]);

  if (!workspace) return null;
  const term = workspace.config.terminology;

  const activeRow =
    rankedAccounts.find((r) => r.account.id === selectedId) ?? rankedAccounts[0] ?? null;

  const allSnapshots = Object.values(workspace.healthByAccount);
  const healthyCount = allSnapshots.filter((s) => s.category === 'Healthy').length;
  const watchlistCount = allSnapshots.filter((s) => s.category === 'Watchlist').length;
  const atRiskCount = allSnapshots.filter((s) => s.category === 'At Risk').length;
  const avgScore =
    allSnapshots.length > 0
      ? Math.round(allSnapshots.reduce((s, h) => s + h.overallScore, 0) / allSnapshots.length)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            {term.accountSingular} Health &amp; Risk Intelligence
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Transparent weighted health scoring (0–100) derived strictly from observed interactions,
            issue severity, resolution speed, and commitment execution.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setActiveModule('config')}>
          <Sliders className="w-3.5 h-3.5" />
          Configure Health Weights
        </Button>
      </div>

      {/* Portfolio Health Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Average Portfolio Health"
          value={`${avgScore}/100`}
          tone={avgScore >= 75 ? 'ok' : avgScore >= 55 ? 'warn' : 'error'}
          subtext="Weighted across all monitored accounts"
          onClick={() => setCategoryFilter('ALL')}
        />
        <MetricTile
          label="Healthy"
          value={healthyCount}
          tone="ok"
          subtext={`Score ≥ ${workspace.config.escalationThresholds.healthyMinScore}`}
          onClick={() => setCategoryFilter('Healthy')}
        />
        <MetricTile
          label="Watchlist"
          value={watchlistCount}
          tone="warn"
          subtext={`Score ${workspace.config.escalationThresholds.watchlistMinScore}–${workspace.config.escalationThresholds.healthyMinScore - 1}`}
          onClick={() => setCategoryFilter('Watchlist')}
        />
        <MetricTile
          label="At Risk"
          value={atRiskCount}
          tone={atRiskCount > 0 ? 'error' : 'ok'}
          subtext={`Score < ${workspace.config.escalationThresholds.watchlistMinScore}`}
          onClick={() => setCategoryFilter('At Risk')}
        />
      </div>

      {/* Split Account Ranking + Deep Factor Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <Panel className="xl:col-span-5 overflow-hidden">
          <SectionHeader
            title={`Ranked ${term.accountPlural}`}
            description="Lowest score first — click to inspect factor math"
            action={
              categoryFilter !== 'ALL' ? (
                <Button variant="ghost" size="sm" onClick={() => setCategoryFilter('ALL')}>
                  Show All
                </Button>
              ) : undefined
            }
          />
          <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
            {rankedAccounts.map(({ account, health }) => {
              const isSelected = activeRow?.account.id === account.id;
              return (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => setSelectedId(account.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{account.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {account.industry} · {account.ownerName}
                      </p>
                    </div>
                    <HealthScoreInline score={health.overallScore} category={health.category} />
                  </div>
                </button>
              );
            })}
          </div>
        </Panel>

        <div className="xl:col-span-7 space-y-5">
          {activeRow && (
            <>
              <Panel>
                <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-semibold text-slate-900">
                        {activeRow.account.name}
                      </h2>
                      <StatusText
                        tone={statusToneForQualification(activeRow.health.category)}
                        label={`${activeRow.health.overallScore}/100 · ${activeRow.health.category}`}
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {activeRow.account.industry} · {activeRow.account.segment} · Owner:{' '}
                      {activeRow.account.ownerName}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigateToAccount(activeRow.account.id)}
                  >
                    Open Account 360
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </div>

                {/* 6 Factor Contribution Breakdown */}
                <div className="p-5 space-y-4">
                  <p className="text-xs font-semibold text-slate-900">
                    Explainable Factor Contribution Breakdown
                  </p>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                    {activeRow.health.factors.map((f) => (
                      <div key={f.key} className="p-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900">{f.label}</span>
                          <div className="flex items-center gap-4 font-mono tabular-nums text-[11px]">
                            <span className="text-slate-500">Weight: {f.weightPct}%</span>
                            <span className="text-slate-700">Factor Score: {f.rawScore}/100</span>
                            <span className="font-semibold text-slate-900">
                              +{f.weightedContribution} pts
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                          <div
                            className={`h-full ${
                              f.rawScore >= 75
                                ? 'bg-emerald-600'
                                : f.rawScore >= 55
                                  ? 'bg-amber-500'
                                  : 'bg-red-600'
                            }`}
                            style={{ width: `${Math.max(3, f.rawScore)}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500">{f.explanation}</p>
                      </div>
                    ))}
                  </div>

                  {/* Risk Explanation & Next Best Action */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="bg-slate-50 rounded-md p-4 space-y-2">
                      <p className="text-xs font-semibold text-slate-900">Observed Risk Summary</p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {activeRow.health.riskExplanation}
                      </p>
                      {activeRow.health.observedRiskSignals.length > 0 && (
                        <ul className="space-y-1 pt-1">
                          {activeRow.health.observedRiskSignals.map((sig, i) => (
                            <li key={i} className="text-[11px] text-amber-900">
                              • {sig}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="bg-slate-50 rounded-md p-4 space-y-2">
                      <p className="text-xs font-semibold text-slate-900">
                        Recommended Next Best Action
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {activeRow.health.recommendedNextBestAction}
                      </p>
                    </div>
                  </div>
                </div>
              </Panel>

              {/* Historical Health Trend */}
              <Panel>
                <SectionHeader
                  title="Historical Health Score Trend"
                  description="Baseline progression through current live recalculation"
                />
                <div className="p-5 h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={activeRow.health.history}
                      margin={{ top: 8, right: 16, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fontSize: 11, fill: '#64748B' }}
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
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#0F172A"
                        strokeWidth={2}
                        dot={{ r: 3.5, fill: '#1D4ED8' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Panel>

              {/* Methodology Honesty Note */}
              <div className="flex items-start gap-2.5 text-xs text-slate-500 px-1">
                <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{activeRow.health.methodologyNote}</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
