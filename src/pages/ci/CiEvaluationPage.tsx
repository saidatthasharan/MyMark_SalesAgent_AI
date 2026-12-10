import React from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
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
  const { workspace, busyAction, runEvalBenchmark } = useCi();
  const benchmarks = workspace?.evalBenchmarks || [];
  const runs = workspace?.evalRuns || [];

  return (
    <div className="space-y-6">
      <Banner
        tone="info"
        title="Automated QA vs Human Review Separation"
        message="Benchmarks below execute the live post-interaction ingestion, MMI v2, CRM/ERP correlation, policy retrieval, routing, and governance pipeline. Every automated run is explicitly tagged Pending Human Review and never substitutes for human QA sign-off."
      />

      <Panel>
        <SectionHeader
          title="Post-Interaction QA Benchmarks"
          description="Verify requirement accuracy, multilingual code-mixed understanding, approved policy grounding, ambiguity triage, and Restricted-tier blocking."
        />
        <div className="divide-y divide-slate-100">
          {benchmarks.map((bm) => (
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

      <Panel>
        <SectionHeader
          title="Executed Benchmark Reports"
          description="Auditable pass/fail checks per run with separate automated score and human review status."
        />
        {runs.length === 0 ? (
          <EmptyState
            title="No benchmark runs executed yet"
            description="Run any post-interaction QA benchmark above to inspect verified pass/fail checks."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {runs.map((run) => (
              <div key={run.runId} className="p-5 space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{run.benchmarkTitle}</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {run.runId} · {formatShortDate(run.executedAt)} · Type:{' '}
                      {formatLabel(run.evaluationType)} · Human Review:{' '}
                      {formatLabel(run.humanReviewStatus)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold font-mono text-slate-900">
                      {run.overallScore}%
                    </span>
                    <StatusText
                      tone={run.passed ? 'ok' : 'error'}
                      label={run.passed ? 'Automated Checks Passed' : 'Attention Required'}
                    />
                  </div>
                </div>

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
