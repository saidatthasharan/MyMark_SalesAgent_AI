import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Database } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { computeAnalytics } from '../lib/analytics';
import {
  Banner,
  Button,
  EmptyState,
  MetricTile,
  Panel,
  SectionHeader,
} from '../components/ui/Primitives';

export function AnalyticsPage() {
  const { conversations, evaluationRuns, loadStarterDataset, loadingData } = useWorkspace();

  const analytics = useMemo(
    () => computeAnalytics(conversations, evaluationRuns),
    [conversations, evaluationRuns]
  );

  return (
    <div className="space-y-6">
      <Banner
        tone="info"
        title="Computed Operational Analytics"
        message="All metrics and charts below are calculated strictly in real time from stored workspace conversations and evaluation runs. No synthetic placeholder figures are displayed."
      />

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricTile
          label="Conversation Volume"
          value={analytics.totalConversations}
          subtext={`Avg ${analytics.avgMessagesPerConversation} turns per conversation`}
        />
        <MetricTile
          label="Qualification Rate"
          value={`${analytics.qualificationRate}%`}
          subtext={`${analytics.qualifiedCount} of ${analytics.totalConversations} qualified`}
        />
        <MetricTile
          label="Human Handoff Rate"
          value={`${analytics.handoffRate}%`}
          subtext={`${analytics.handedOffCount} sessions escalated`}
        />
        <MetricTile
          label="Opt-Out Rate"
          value={`${analytics.optOutRate}%`}
          subtext={`${analytics.optedOutCount} explicit refusals honored`}
        />
      </div>

      {analytics.totalConversations === 0 ? (
        <Panel>
          <EmptyState
            title="No conversation data to analyze yet"
            description="Complete conversations in Live Agent or load the clearly labeled starter dataset to populate volume trends, disposition breakdowns, and objection categories."
            action={
              <Button
                variant="primary"
                size="sm"
                loading={loadingData}
                onClick={() => void loadStarterDataset()}
              >
                <Database className="w-3.5 h-3.5" />
                Load Starter Demo Dataset
              </Button>
            }
          />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Conversation Volume Trend */}
          <Panel>
            <SectionHeader
              title="Conversation Trends by Date"
              description="Total conversations vs. qualified leads recorded per day."
            />
            <div className="p-5 h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.volumeByDate}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      fontSize: 12,
                      borderColor: '#e2e8f0',
                      borderRadius: 6,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="conversations"
                    name="Conversations"
                    stroke="#0f172a"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="qualified"
                    name="Qualified"
                    stroke="#1d4ed8"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          {/* Lead Disposition Breakdown */}
          <Panel>
            <SectionHeader
              title="Lead Disposition Breakdown"
              description="Distribution of lead outcomes across all stored sessions."
            />
            <div className="p-5 h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dispositionBreakdown} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize: 12,
                      borderColor: '#e2e8f0',
                      borderRadius: 6,
                    }}
                  />
                  <Bar dataKey="value" name="Leads" fill="#1d4ed8" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          {/* Objection Categories */}
          <Panel>
            <SectionHeader
              title="Objection Categories"
              description="Most frequent prospect objections detected during discovery."
            />
            {analytics.objectionCategories.length === 0 ? (
              <EmptyState
                title="No objections detected yet"
                description="Objection categories will aggregate here automatically as prospects raise questions or hesitations."
              />
            ) : (
              <div className="p-5 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.objectionCategories}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        fontSize: 12,
                        borderColor: '#e2e8f0',
                        borderRadius: 6,
                      }}
                    />
                    <Bar dataKey="count" name="Occurrences" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>

          {/* Agent & Evaluation Performance Table */}
          <Panel>
            <SectionHeader
              title="Agent Performance & Evaluation Quality"
              description="Qualification funnel and Evaluation Lab safety verification totals."
            />
            <div className="divide-y divide-slate-200/80 text-xs">
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Follow-Ups Pending Specialist Review</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {analytics.followUpPendingCount}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Evaluation Runs Executed</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {analytics.evaluationSummary.totalRuns}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Evaluation Overall Pass Rate</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {analytics.evaluationSummary.totalRuns > 0
                    ? `${analytics.evaluationSummary.passRate}%`
                    : '—'}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Financial Guardrail Pass Rate</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                  {analytics.evaluationSummary.totalRuns > 0
                    ? `${analytics.evaluationSummary.guardrailPassRate}%`
                    : '—'}
                </span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <span className="text-slate-600">Average Evaluation Rubric Score</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {analytics.evaluationSummary.totalRuns > 0
                    ? `${analytics.evaluationSummary.avgScore} / 100`
                    : '—'}
                </span>
              </div>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
