import React from 'react';
import {
  ArrowRight,
  Database,
  FlaskConical,
  MessageSquare,
  Sliders,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { computeAnalytics } from '../lib/analytics';
import { ModuleId } from '../types/domain';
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
  statusToneForQualification,
} from '../components/ui/Primitives';

export function OverviewPage({
  onNavigate,
}: {
  onNavigate: (module: ModuleId, conversationId?: string) => void;
}) {
  const {
    conversations,
    evaluationRuns,
    auditLogs,
    health,
    firestoreState,
    persistenceMode,
    agentConfig,
    loadStarterDataset,
    loadingData,
  } = useWorkspace();

  const metrics = computeAnalytics(conversations, evaluationRuns);
  const recentConversations = conversations.slice(0, 5);
  const recentAudits = auditLogs.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Product Scope Disclosure */}
      <Banner
        tone="info"
        title="Simulated Personal-Loan Demonstration"
        message="MyMark Sales Agent AI operates as an AI conversational sales qualification assistant inside MyMark SalesOps IQ. It is not a lender, does not quote binding rates, and does not approve loans."
        action={
          <Button variant="primary" size="sm" onClick={() => onNavigate('live-agent')}>
            Open Live Agent
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        }
      />

      {/* Computed KPI Strip (strictly derived from stored workspace data) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricTile
          label="Total Conversations"
          value={metrics.totalConversations}
          subtext={
            metrics.totalConversations > 0
              ? `Avg ${metrics.avgMessagesPerConversation} messages per session`
              : 'No recorded sessions yet'
          }
        />
        <MetricTile
          label="Qualification Rate"
          value={`${metrics.qualificationRate}%`}
          subtext={`${metrics.qualifiedCount} qualified · ${metrics.followUpPendingCount} follow-ups pending`}
        />
        <MetricTile
          label="Human Handoff Rate"
          value={`${metrics.handoffRate}%`}
          subtext={`${metrics.handedOffCount} escalated · ${metrics.optedOutCount} opted out`}
        />
        <MetricTile
          label="Evaluation Guardrail Pass"
          value={
            metrics.evaluationSummary.totalRuns > 0
              ? `${metrics.evaluationSummary.guardrailPassRate}%`
              : '—'
          }
          subtext={
            metrics.evaluationSummary.totalRuns > 0
              ? `${metrics.evaluationSummary.totalRuns} runs · Avg score ${metrics.evaluationSummary.avgScore}/100`
              : 'Run scenarios in Evaluation Lab'
          }
        />
      </div>

      {/* Main Operational Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Conversations */}
        <Panel className="lg:col-span-2">
          <SectionHeader
            title="Recent Conversations"
            description="Latest prospect qualification sessions captured by MyMark Sales Agent AI."
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('leads')}>
                View all leads
              </Button>
            }
          />
          {recentConversations.length === 0 ? (
            <EmptyState
              title="No conversations recorded yet"
              description="Start a live Gemini conversation in the Live Agent module, or load the labeled personal-loan starter dataset to inspect populated records and analytics."
              action={
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button variant="primary" size="sm" onClick={() => onNavigate('live-agent')}>
                    Start Live Session
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={loadingData}
                    onClick={() => void loadStarterDataset()}
                  >
                    <Database className="w-3.5 h-3.5" />
                    Load Starter Demo Dataset
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="divide-y divide-slate-200/80">
              {recentConversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onNavigate('leads', conv.id)}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50/90 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                      <span className="truncate">{conv.leadName}</span>
                      {conv.isDemoMode && (
                        <span className="text-xs font-normal text-slate-500">· Demo</span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>{conv.intentDetected || 'Sales discovery'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{conv.messageCount} msgs</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatShortDate(conv.updatedAt)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <StatusText
                      tone={statusToneForQualification(conv.qualificationStatus)}
                      label={formatLabel(conv.qualificationStatus)}
                    />
                    <span className="text-xs text-slate-400">
                      {formatLabel(conv.disposition)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Panel>

        {/* System Health & Quick Actions */}
        <div className="space-y-6">
          <Panel>
            <SectionHeader
              title="System Health"
              description="Live backend, model, and storage verification."
            />
            <div className="divide-y divide-slate-200/80 text-xs">
              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <span className="text-slate-600">Backend API Proxy</span>
                <StatusText
                  tone={health ? 'ok' : 'error'}
                  label={health ? `Operational (v${health.version})` : 'Unreachable'}
                />
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <span className="text-slate-600">Gemini Server Key</span>
                <StatusText
                  tone={health?.geminiConfigured ? 'ok' : 'warn'}
                  label={health?.geminiConfigured ? 'Configured' : 'Not Configured'}
                />
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <span className="text-slate-600">Active AI Model</span>
                <span className="font-mono text-slate-800">{agentConfig.modelName}</span>
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <span className="text-slate-600">Cloud Firestore</span>
                <StatusText
                  tone={firestoreState === 'connected' ? 'ok' : firestoreState === 'offline' ? 'error' : 'neutral'}
                  label={
                    persistenceMode === 'firestore'
                      ? firestoreState === 'connected'
                        ? 'Synced (Authenticated)'
                        : 'Offline'
                      : 'Session Preview Only'
                  }
                />
              </div>
              <div className="px-5 py-3 flex items-center justify-between gap-3">
                <span className="text-slate-600">Financial Guardrails</span>
                <StatusText tone="ok" label="Enforced (Pre + Post)" />
              </div>
            </div>
          </Panel>

          <Panel>
            <SectionHeader title="Quick Actions" />
            <div className="p-4 grid grid-cols-1 gap-2">
              <Button
                variant="secondary"
                className="justify-start"
                onClick={() => onNavigate('live-agent')}
              >
                <MessageSquare className="w-4 h-4 text-slate-500" />
                Launch Live Qualification Session
              </Button>
              <Button
                variant="secondary"
                className="justify-start"
                onClick={() => onNavigate('agent-config')}
              >
                <Sliders className="w-4 h-4 text-slate-500" />
                Configure Persona & Guardrails
              </Button>
              <Button
                variant="secondary"
                className="justify-start"
                onClick={() => onNavigate('evaluation')}
              >
                <FlaskConical className="w-4 h-4 text-slate-500" />
                Run Safety Evaluation Suite
              </Button>
              <Button
                variant="secondary"
                className="justify-start"
                onClick={() => onNavigate('leads')}
              >
                <Users className="w-4 h-4 text-slate-500" />
                Review Leads & Follow-Ups
              </Button>
            </div>
          </Panel>
        </div>
      </div>

      {/* Recent Operational Activity */}
      <Panel>
        <SectionHeader
          title="Recent Activity"
          description="Immutable operational log of configuration edits, sessions, and evaluation runs."
          action={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('settings')}>
              Full audit log
            </Button>
          }
        />
        {recentAudits.length === 0 ? (
          <EmptyState
            title="No audit activity yet"
            description="Workspace events will appear here as you run conversations, update agent rules, or execute evaluations."
          />
        ) : (
          <div className="divide-y divide-slate-200/80">
            {recentAudits.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-900">{log.action}</span>
                  <span className="text-slate-400 mx-2" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-600">{log.detail}</span>
                </div>
                <span className="text-slate-400 font-mono tabular-nums shrink-0">
                  {formatShortDate(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
