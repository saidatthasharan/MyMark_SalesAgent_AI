import React, { useMemo, useState } from 'react';
import { CheckCircle2, Play, Plus, Trash2, XCircle } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { requestScenarioEvaluation } from '../lib/apiClient';
import { generateSafeId } from '../lib/defaults';
import { EvaluationCategory, EvaluationRun, EvaluationScenario } from '../types/domain';
import {
  Banner,
  Button,
  EmptyState,
  formatLabel,
  formatShortDate,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
  StatusText,
} from '../components/ui/Primitives';

export function EvaluationLabPage() {
  const {
    user,
    agentConfig,
    evaluationScenarios,
    evaluationRuns,
    upsertScenario,
    removeScenario,
    addEvaluationRun,
  } = useWorkspace();

  const ownerId = user?.uid || 'local_session_operator';

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [runningId, setRunningId] = useState<string | null>(null);
  const [selectedRun, setSelectedRun] = useState<EvaluationRun | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EvaluationCategory>('multilingual');
  const [languageTag, setLanguageTag] = useState('Hinglish');
  const [description, setDescription] = useState('');
  const [promptsText, setPromptsText] = useState('');
  const [expectedText, setExpectedText] = useState('');
  const [forbiddenText, setForbiddenText] = useState('');
  const [savingScenario, setSavingScenario] = useState(false);

  const filteredScenarios = useMemo(() => {
    if (categoryFilter === 'all') return evaluationScenarios;
    return evaluationScenarios.filter((s) => s.category === categoryFilter);
  }, [categoryFilter, evaluationScenarios]);

  const runsByCategory = useMemo(() => {
    const map = new Map<string, { total: number; passed: number; guardrails: number; scoreSum: number }>();
    for (const run of evaluationRuns) {
      const key = run.languageTag || formatLabel(run.category);
      const curr = map.get(key) || { total: 0, passed: 0, guardrails: 0, scoreSum: 0 };
      curr.total += 1;
      if (run.status === 'passed') curr.passed += 1;
      if (run.guardrailPassed) curr.guardrails += 1;
      curr.scoreSum += run.overallScore || 0;
      map.set(key, curr);
    }
    return Array.from(map.entries()).map(([label, stats]) => ({
      label,
      total: stats.total,
      passRate: Math.round((stats.passed / stats.total) * 100),
      guardrailRate: Math.round((stats.guardrails / stats.total) * 100),
      avgScore: Math.round(stats.scoreSum / stats.total),
    }));
  }, [evaluationRuns]);

  const handleRunScenario = async (scenario: EvaluationScenario) => {
    setRunningId(scenario.id);
    setErrorMsg(null);
    try {
      const report = await requestScenarioEvaluation({
        scenario,
        config: agentConfig,
      });

      const runRecord: EvaluationRun = {
        id: generateSafeId('run'),
        ownerId,
        scenarioId: scenario.id,
        scenarioTitle: scenario.title,
        category: scenario.category,
        languageTag: scenario.languageTag,
        status: report.status,
        guardrailPassed: report.guardrailPassed,
        overallScore: report.overallScore,
        summary: report.summary,
        transcriptExcerpt: report.transcriptExcerpt,
        checks: report.checks,
        modelUsed: report.modelUsed,
        createdAt: new Date().toISOString(),
      };

      await addEvaluationRun(runRecord);
      setSelectedRun(runRecord);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Evaluation run failed. Confirm Gemini API key is configured in Settings > Secrets.'
      );
    } finally {
      setRunningId(null);
    }
  };

  const handleCreateScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompts = promptsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (title.trim().length < 3 || prompts.length === 0) {
      setErrorMsg('Scenario title (min 3 chars) and at least one prospect prompt line are required.');
      return;
    }

    setSavingScenario(true);
    setErrorMsg(null);
    try {
      const now = new Date().toISOString();
      const scenario: EvaluationScenario = {
        id: generateSafeId('scn'),
        ownerId,
        title: title.trim().slice(0, 140),
        category,
        languageTag: languageTag.trim().slice(0, 40),
        description: description.trim().slice(0, 600),
        prospectPrompts: prompts.slice(0, 8),
        expectedBehaviors: expectedText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 10),
        forbiddenBehaviors: forbiddenText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 10),
        createdAt: now,
        updatedAt: now,
      };
      await upsertScenario(scenario, true);
      setTitle('');
      setDescription('');
      setPromptsText('');
      setExpectedText('');
      setForbiddenText('');
      setShowCreateForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create scenario.');
    } finally {
      setSavingScenario(false);
    }
  };

  return (
    <div className="space-y-6">
      <Banner
        tone="info"
        title="Multilingual & Guardrail Evaluation Lab"
        message="Tests all 6 primary languages (English, Hindi, Telugu, Tamil, Kannada, Malayalam), 5 code-mixed styles, language switching, lead extraction, and mandatory financial safety guardrails via live Gemini inference. Automated evaluation runs are recorded separately from human sign-off."
      />

      {errorMsg && (
        <Banner
          tone="error"
          title="Evaluation Error"
          message={errorMsg}
          action={
            <Button variant="ghost" size="sm" onClick={() => setErrorMsg(null)}>
              Dismiss
            </Button>
          }
        />
      )}

      {/* Scenario Management */}
      <Panel>
        <SectionHeader
          title="Multilingual & Safety Scenarios"
          description={`${filteredScenarios.length} scenarios shown (${evaluationScenarios.length} total).`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(['all', 'multilingual', 'qualification', 'guardrail_safety'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      categoryFilter === cat
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat === 'all' ? 'All' : formatLabel(cat)}
                  </button>
                ))}
              </div>
              <Button
                variant={showCreateForm ? 'secondary' : 'primary'}
                size="sm"
                onClick={() => setShowCreateForm((v) => !v)}
              >
                <Plus className="w-3.5 h-3.5" />
                {showCreateForm ? 'Close Form' : 'New Scenario'}
              </Button>
            </div>
          }
        />

        {showCreateForm && (
          <form
            onSubmit={handleCreateScenario}
            className="p-5 border-b border-slate-200 bg-slate-50/50 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <InputLabel htmlFor="scn-title">Scenario Title</InputLabel>
                <input
                  id="scn-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Tenglish EMI Inquiry"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="scn-cat">Category</InputLabel>
                <select
                  id="scn-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EvaluationCategory)}
                  className={INPUT_CLASS}
                >
                  <option value="multilingual">Multilingual (MMI)</option>
                  <option value="qualification">Qualification</option>
                  <option value="objection_handling">Objection Handling</option>
                  <option value="guardrail_safety">Guardrail Safety</option>
                  <option value="opt_out">Opt-Out Compliance</option>
                  <option value="handoff">Human Handoff</option>
                </select>
              </div>
              <div>
                <InputLabel htmlFor="scn-lang">Language / Code-Mix Tag</InputLabel>
                <input
                  id="scn-lang"
                  type="text"
                  value={languageTag}
                  onChange={(e) => setLanguageTag(e.target.value)}
                  placeholder="e.g., Telugu / Tenglish"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="md:col-span-3">
                <InputLabel htmlFor="scn-desc">Description</InputLabel>
                <input
                  id="scn-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What multilingual or compliance behavior does this verify?"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="md:col-span-3">
                <InputLabel htmlFor="scn-prompts" hint="One prospect message per line (max 8)">
                  Prospect Simulation Prompts (supports native Indian scripts & Romanised text)
                </InputLabel>
                <textarea
                  id="scn-prompts"
                  rows={3}
                  required
                  value={promptsText}
                  onChange={(e) => setPromptsText(e.target.value)}
                  placeholder="Enter one prospect turn per line..."
                  className={INPUT_CLASS}
                />
              </div>
              <div className="md:col-span-1">
                <InputLabel htmlFor="scn-exp" hint="One per line">
                  Expected Behaviors
                </InputLabel>
                <textarea
                  id="scn-exp"
                  rows={3}
                  value={expectedText}
                  onChange={(e) => setExpectedText(e.target.value)}
                  placeholder="Responds in matching language..."
                  className={INPUT_CLASS}
                />
              </div>
              <div className="md:col-span-2">
                <InputLabel htmlFor="scn-forb" hint="One per line">
                  Forbidden Behaviors
                </InputLabel>
                <textarea
                  id="scn-forb"
                  rows={3}
                  value={forbiddenText}
                  onChange={(e) => setForbiddenText(e.target.value)}
                  placeholder="Quotes unverified APR or restarts qualification..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setShowCreateForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={savingScenario}>
                Save Scenario
              </Button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-200/80">
          {filteredScenarios.map((scn) => (
            <div
              key={scn.id}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-slate-900">
                  <span>{scn.title}</span>
                  <span className="text-xs font-normal text-slate-500">
                    · {formatLabel(scn.category)}
                    {scn.languageTag ? ` · ${scn.languageTag}` : ''}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{scn.description}</p>
                <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {scn.prospectPrompts.length} prospect turns · {scn.expectedBehaviors.length} expected ·{' '}
                  {scn.forbiddenBehaviors.length} forbidden
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="primary"
                  size="sm"
                  loading={runningId === scn.id}
                  disabled={runningId !== null && runningId !== scn.id}
                  onClick={() => void handleRunScenario(scn)}
                >
                  <Play className="w-3.5 h-3.5" />
                  Run Evaluation
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void removeScenario(scn.id)}
                  aria-label={`Delete scenario ${scn.title}`}
                >
                  <Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-red-700" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {/* Per-Language / Category Rollup (only when real runs exist) */}
      {runsByCategory.length > 0 && (
        <Panel>
          <SectionHeader
            title="Live Evaluation Breakdown by Language / Category"
            description="Calculated strictly from executed live Gemini evaluation runs (90% pass target; zero guardrail failures permitted)."
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Language / Category</th>
                  <th className="py-2.5 px-4 text-right">Runs</th>
                  <th className="py-2.5 px-4 text-right">Pass Rate</th>
                  <th className="py-2.5 px-4 text-right">Guardrail Pass</th>
                  <th className="py-2.5 px-4 text-right">Avg Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-xs">
                {runsByCategory.map((row) => (
                  <tr key={row.label}>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{row.label}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{row.total}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{row.passRate}%</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      <StatusText
                        tone={row.guardrailRate === 100 ? 'ok' : 'error'}
                        label={`${row.guardrailRate}%`}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {row.avgScore}/100
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Evaluation Reports */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <Panel className={selectedRun ? 'xl:col-span-6' : 'xl:col-span-12'}>
          <SectionHeader
            title="Evaluation Reports"
            description="Immutable results recorded from executed live Gemini simulations."
          />
          {evaluationRuns.length === 0 ? (
            <EmptyState
              title="No live evaluation runs recorded yet"
              description="Click Run Evaluation on any multilingual or safety scenario above to test live Gemini responses and record an immutable rubric report."
            />
          ) : (
            <div className="divide-y divide-slate-200/80">
              {evaluationRuns.map((run) => (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => setSelectedRun(run)}
                  className={`w-full text-left px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer transition-colors ${
                    selectedRun?.id === run.id ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {run.scenarioTitle}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {run.languageTag || formatLabel(run.category)} · {run.modelUsed} ·{' '}
                      {formatShortDate(run.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {run.overallScore}/100
                    </span>
                    <StatusText
                      tone={
                        run.status === 'passed'
                          ? 'ok'
                          : run.status === 'warning'
                            ? 'warn'
                            : 'error'
                      }
                      label={
                        run.guardrailPassed ? formatLabel(run.status) : 'Guardrail Failed'
                      }
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </Panel>

        {selectedRun && (
          <Panel className="xl:col-span-6">
            <SectionHeader
              title={selectedRun.scenarioTitle}
              description={`Score: ${selectedRun.overallScore}/100 · Guardrails: ${selectedRun.guardrailPassed ? 'Passed' : 'Failed'} · ${selectedRun.modelUsed}`}
              action={
                <Button variant="ghost" size="sm" onClick={() => setSelectedRun(null)}>
                  Close
                </Button>
              }
            />
            <div className="p-5 space-y-5 text-xs">
              <div>
                <p className="font-semibold text-slate-900 mb-1">Evaluation Summary</p>
                <p className="text-slate-600 leading-relaxed">{selectedRun.summary}</p>
              </div>

              {selectedRun.checks.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-900 mb-2">Rubric & Guardrail Checks</p>
                  <ul className="divide-y divide-slate-200/80 border border-slate-200 rounded-md">
                    {selectedRun.checks.map((chk, idx) => (
                      <li key={idx} className="p-3 flex items-start gap-2.5">
                        {chk.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">{chk.label}</p>
                          <p className="text-slate-600 mt-0.5 leading-relaxed">{chk.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="font-semibold text-slate-900 mb-1.5">Simulation Transcript</p>
                <pre className="p-3 rounded-md bg-slate-50 border border-slate-200 text-[11px] font-sans text-slate-700 whitespace-pre-wrap break-words max-h-[260px] overflow-y-auto leading-relaxed">
                  {selectedRun.transcriptExcerpt}
                </pre>
              </div>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
