import React from 'react';
import { CheckCircle2, Play, ShieldCheck, XCircle } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import {
  Banner,
  Button,
  EmptyState,
  formatLabel,
  formatShortDate,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

export function CiEvaluationPage() {
  const { workspace, busyAction, runEvalBenchmark, recordHumanEvalReview } = useCi();
  const benchmarks = workspace?.evalBenchmarks || [];
  const runs = workspace?.evalRuns || [];

  const coreBenchmarks = benchmarks.filter((b) => !b.isIndustryFixture);
  const fixtureBenchmarks = benchmarks.filter((b) => b.isIndustryFixture);

  return (
    <div className="space-y-6">
      <Banner
        tone="info"
        title="Automated QA vs Human Review Separation"
        message="Automated benchmarks exercise the live post-interaction ingestion, multilingual analysis, verified-ID correlation, policy engine, and governance pipeline across multiple industries. Every automated run starts as Pending Human Review until a qualified reviewer records human verification."
      />

      {/* Multi-Industry Primary Benchmarks */}
      <Panel>
        <SectionHeader
          title="Multi-Industry & Safety QA Benchmarks"
          description="Tests Enterprise SaaS, Healthcare, Logistics, Unknown-Category fallback, Ambiguous Identity blocking, and Prompt-Injection + Restricted Tier-4 enforcement."
        />
        <div className="divide-y divide-slate-100">
          {coreBenchmarks.map((bm) => (
            <div
              key={bm.benchmarkId}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{bm.title}</span>
                  <span className="text-[11px] text-slate-500">· {bm.industryTag}</span>
                  <span className="font-mono text-[11px] text-blue-700">{bm.languageTag}</span>
                </div>
                <p className="text-slate-600 leading-relaxed">{bm.description}</p>
                <p className="text-[11px] font-mono text-slate-500">
                  Expected Dept: {bm.expected.departmentId} · Sales Lead:{' '}
                  {String(bm.expected.isSalesLead)} · Language:{' '}
                  {bm.expected.expectedLanguage.toUpperCase()}
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                loading={busyAction === `eval_${bm.benchmarkId}`}
                onClick={() => void runEvalBenchmark(bm.benchmarkId)}
              >
                <Play className="w-3.5 h-3.5" />
                Run Benchmark
              </Button>
            </div>
          ))}
        </div>
      </Panel>

      {/* Industry-Specific Regression Fixtures */}
      {fixtureBenchmarks.length > 0 && (
        <Panel>
          <SectionHeader
            title="Industry-Specific QA Fixtures (Optional Domain Packs)"
            description="Retained industry QA fixtures (such as Banking & Financial Services) for multilingual and policy-expiry regression testing."
          />
          <div className="divide-y divide-slate-100">
            {fixtureBenchmarks.map((bm) => (
              <div
                key={bm.benchmarkId}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{bm.title}</span>
                    <span className="font-mono text-[11px] text-blue-700">{bm.languageTag}</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{bm.description}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={busyAction === `eval_${bm.benchmarkId}`}
                  onClick={() => void runEvalBenchmark(bm.benchmarkId)}
                >
                  <Play className="w-3.5 h-3.5" />
                  Run Fixture
                </Button>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Executed Benchmark Reports with Human Sign-Off */}
      <Panel>
        <SectionHeader
          title="Executed Benchmark Reports"
          description="Automated test results are clearly separated from human QA verification."
        />
        {runs.length === 0 ? (
          <EmptyState
            title="No benchmark runs executed yet"
            description="Run any multi-industry benchmark above to inspect automated pass/fail assertions and record human QA sign-off."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {runs.map((run) => (
              <div key={run.runId} className="p-5 space-y-3 text-xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{run.benchmarkTitle}</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {run.runId} · {run.industryTag} · {formatShortDate(run.executedAt)} ·
                      Automated Score: {run.overallScore}%
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <StatusText
                      tone={run.passed ? 'ok' : 'error'}
                      label={run.passed ? 'Automated Checks Passed' : 'Automated Check Failed'}
                    />
                    <span className="text-slate-300">|</span>
                    <StatusText
                      tone={
                        run.humanReviewStatus === 'human_verified'
                          ? 'ok'
                          : run.humanReviewStatus === 'human_rejected'
                            ? 'error'
                            : 'warn'
                      }
                      label={formatLabel(run.humanReviewStatus)}
                    />
                    {run.humanReviewStatus === 'pending_human_review' && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={busyAction === `eval_hr_${run.runId}`}
                          onClick={() =>
                            void recordHumanEvalReview(
                              run.runId,
                              'human_verified',
                              'Verified automated evidence and routing output.'
                            )
                          }
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verify QA Run
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={busyAction === `eval_hr_${run.runId}`}
                          onClick={() =>
                            void recordHumanEvalReview(
                              run.runId,
                              'human_rejected',
                              'Flagged for human QA follow-up.'
                            )
                          }
                        >
                          Reject
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {run.humanReviewedBy && (
                  <p className="text-[11px] text-slate-500">
                    Human reviewer: {run.humanReviewedBy} ({formatShortDate(run.humanReviewedAt || run.executedAt)})
                    {run.humanReviewNotes ? ` — ${run.humanReviewNotes}` : ''}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {run.checks.map((chk, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-slate-200/80 p-3 flex items-start gap-2"
                    >
                      {chk.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-semibold text-slate-900">{chk.label}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">{chk.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
