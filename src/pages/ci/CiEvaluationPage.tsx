import React, { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { EvaluationRun } from '../../types/ci';
import {
  Button,
  CollapsibleSection,
  ConfirmDialog,
  EmptyState,
  HelpTooltip,
  MetricTile,
  Panel,
  SectionHeader,
  StatusText,
  formatShortDate,
} from '../../components/ui/Primitives';
import { CONTEXTUAL_HELP } from '../../lib/businessLabels';

export function CiEvaluationPage() {
  const {
    workspace,
    busyAction,
    runEvalBenchmark,
    recordHumanEvalReview,
    openConversation,
  } = useCi();

  const [pendingReview, setPendingReview] = useState<{
    run: EvaluationRun;
    status: 'human_verified' | 'human_rejected';
  } | null>(null);

  const metrics = useMemo(() => {
    const runs = workspace?.evalRuns ?? [];
    if (runs.length === 0) {
      return {
        avgScore: null as number | null,
        passedRuns: 0,
        pendingHuman: 0,
        verifiedRuns: 0,
        failedChecks: 0,
        totalChecks: 0,
      };
    }

    const totalScore = runs.reduce((acc, r) => acc + r.overallScore, 0);
    const passedRuns = runs.filter((r) => r.passed).length;
    const pendingHuman = runs.filter((r) => r.humanReviewStatus === 'pending_human_review').length;
    const verifiedRuns = runs.filter((r) => r.humanReviewStatus === 'human_verified').length;
    const totalChecks = runs.reduce((acc, r) => acc + r.checks.length, 0);
    const failedChecks = runs.reduce(
      (acc, r) => acc + r.checks.filter((c) => !c.passed).length,
      0
    );

    return {
      avgScore: Math.round(totalScore / runs.length),
      passedRuns,
      pendingHuman,
      verifiedRuns,
      failedChecks,
      totalChecks,
    };
  }, [workspace]);

  if (!workspace) return null;

  const canSignOff = ['tenant_admin', 'ops_manager', 'approver', 'reviewer', 'analyst'].includes(
    workspace.principal.role
  );

  const handleConfirmReview = async (notes?: string) => {
    if (!pendingReview) return;
    await recordHumanEvalReview(pendingReview.run.runId, pendingReview.status, notes);
    setPendingReview(null);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Quality &amp; Accuracy
            </h1>
            <HelpTooltip
              label="Quality & accuracy"
              explanation={CONTEXTUAL_HELP.analysisQuality}
            />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Confirm that summaries, team routing, business rules and supporting evidence stay
            accurate across industries and languages.
          </p>
        </div>
      </div>

      {/* Business-Readable Quality KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricTile
          label="Analysis quality"
          value={metrics.avgScore !== null ? `${metrics.avgScore}%` : '—'}
          subtext={
            workspace.evalRuns.length > 0
              ? `Average across ${workspace.evalRuns.length} check run${workspace.evalRuns.length === 1 ? '' : 's'}`
              : 'Run a quality check below'
          }
          tone={
            metrics.avgScore === null
              ? 'neutral'
              : metrics.avgScore >= 85
                ? 'ok'
                : 'warn'
          }
        />
        <MetricTile
          label="Checks passed"
          value={
            metrics.totalChecks > 0
              ? `${metrics.totalChecks - metrics.failedChecks}/${metrics.totalChecks}`
              : '—'
          }
          subtext="Classification, rule & evidence checks"
          tone={metrics.failedChecks === 0 && metrics.totalChecks > 0 ? 'ok' : 'neutral'}
        />
        <MetricTile
          label="Waiting for human review"
          value={metrics.pendingHuman}
          subtext="Automated runs awaiting team sign-off"
          tone={metrics.pendingHuman > 0 ? 'warn' : 'ok'}
        />
        <MetricTile
          label="Verified by team"
          value={metrics.verifiedRuns}
          subtext="Confirmed accurate by a human reviewer"
          tone="ok"
        />
        <MetricTile
          label="Failed checks"
          value={metrics.failedChecks}
          subtext="Assertions needing investigation"
          tone={metrics.failedChecks > 0 ? 'error' : 'ok'}
        />
      </div>

      {/* Available Quality Checks */}
      <Panel>
        <SectionHeader
          title="Run an Accuracy Check"
          description="Test how accurately MyMark handles real-world conversations across industries and languages."
        />
        <div className="divide-y divide-slate-200/80">
          {workspace.evalBenchmarks.map((bench) => (
            <div
              key={bench.benchmarkId}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-slate-900">{bench.title}</p>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs text-slate-600">{bench.industryTag}</span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs text-slate-600">{bench.languageTag}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{bench.description}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={busyAction === `eval_${bench.benchmarkId}`}
                onClick={() => void runEvalBenchmark(bench.benchmarkId)}
              >
                <Play className="w-3.5 h-3.5" />
                Run check
              </Button>
            </div>
          ))}
        </div>
      </Panel>

      {/* Quality Check Results (Zero nested cards) */}
      <Panel>
        <SectionHeader
          title="Recent Quality Check Results"
          description="Automated test scores always require human confirmation before being marked verified."
        />
        {workspace.evalRuns.length === 0 ? (
          <EmptyState
            title="No quality checks run yet"
            description="Run any industry or multilingual check above to review accuracy scores and verify evidence quality."
          />
        ) : (
          <div className="divide-y divide-slate-200/80">
            {workspace.evalRuns.map((run) => {
              const reviewMeta =
                run.humanReviewStatus === 'human_verified'
                  ? { label: 'Verified by team', tone: 'ok' as const }
                  : run.humanReviewStatus === 'human_rejected'
                    ? { label: 'Flagged for follow-up', tone: 'error' as const }
                    : { label: 'Waiting for human sign-off', tone: 'warn' as const };
              const passedChecks = run.checks.filter((c) => c.passed).length;

              return (
                <div key={run.runId} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {run.benchmarkTitle}
                        </h3>
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {run.overallScore}%
                        </span>
                        <StatusText
                          tone={run.passed ? 'ok' : 'error'}
                          label={run.passed ? 'Passed' : 'Needs attention'}
                        />
                        <StatusText tone={reviewMeta.tone} label={reviewMeta.label} />
                      </div>
                      <p className="text-xs text-slate-500">
                        {run.industryTag} · {passedChecks} of {run.checks.length} checks passed ·{' '}
                        <span className="font-mono text-[11px] tabular-nums">
                          {formatShortDate(run.executedAt)}
                        </span>
                      </p>
                      {run.humanReviewNotes && (
                        <p className="text-xs text-slate-600">
                          Reviewer note: {run.humanReviewNotes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openConversation(run.interactionId)}
                      >
                        Inspect conversation
                      </Button>
                      {canSignOff && run.humanReviewStatus === 'pending_human_review' && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            loading={busyAction === `eval_hr_${run.runId}`}
                            onClick={() =>
                              setPendingReview({ run, status: 'human_verified' })
                            }
                          >
                            Verify
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busyAction === `eval_hr_${run.runId}`}
                            onClick={() =>
                              setPendingReview({ run, status: 'human_rejected' })
                            }
                          >
                            Flag issue
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Individual Checks in Collapsible Section (no nested boxes) */}
                  <div className="-mx-5 -mb-5">
                    <CollapsibleSection
                      title="Detailed check breakdown"
                      summary={`${passedChecks}/${run.checks.length} assertions passed`}
                    >
                      <div className="divide-y divide-slate-100">
                        {run.checks.map((chk, idx) => (
                          <div
                            key={idx}
                            className="py-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900">{chk.label}</p>
                              <p className="text-slate-600 mt-0.5 leading-relaxed">{chk.detail}</p>
                            </div>
                            <StatusText
                              tone={chk.passed ? 'ok' : 'error'}
                              label={chk.passed ? 'Passed' : 'Failed'}
                            />
                          </div>
                        ))}
                      </div>
                    </CollapsibleSection>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Confirmation Dialog for Human Sign-off */}
      <ConfirmDialog
        open={Boolean(pendingReview)}
        onClose={() => setPendingReview(null)}
        onConfirm={(notes) => void handleConfirmReview(notes)}
        title={
          pendingReview?.status === 'human_verified'
            ? 'Verify quality check'
            : 'Flag quality check for follow-up'
        }
        description={
          pendingReview?.status === 'human_verified'
            ? `Confirm that the summary, routing and evidence in "${pendingReview.run.benchmarkTitle}" meet your quality standards.`
            : `Flag "${pendingReview?.run.benchmarkTitle ?? ''}" so your operations or QA team can review the discrepancy.`
        }
        confirmLabel={
          pendingReview?.status === 'human_verified' ? 'Confirm verification' : 'Flag for follow-up'
        }
        confirmVariant={pendingReview?.status === 'human_rejected' ? 'danger' : 'primary'}
        loading={Boolean(pendingReview && busyAction === `eval_hr_${pendingReview.run.runId}`)}
        requireReason
        reasonLabel="Review notes (optional)"
        reasonPlaceholder="Add any context for the quality log..."
      />
    </div>
  );
}
