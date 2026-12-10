import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Database,
  FileText,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { CiModuleId, EvidenceReference } from '../../types/ci';
import {
  Banner,
  Button,
  EmptyState,
  formatLabel,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

export function CiIntelligencePage({
  onNavigate,
}: {
  onNavigate: (module: CiModuleId) => void;
}) {
  const {
    workspace,
    selectedInteractionId,
    selectInteraction,
    highlightedSegmentId,
    highlightSegment,
    busyAction,
    reanalyzeInteraction,
    runTeluguDemo,
  } = useCi();

  const [transcriptView, setTranscriptView] = useState<'original' | 'redacted' | 'normalized'>(
    'original'
  );

  const interactions = workspace?.interactions || [];
  const bundle =
    interactions.find((b) => b.interaction.interactionId === selectedInteractionId) ||
    interactions[0];

  if (!bundle) {
    return (
      <Panel>
        <EmptyState
          title="No completed interaction selected"
          description="Run the Telugu-English personal-loan application-support demo or ingest a transcript to inspect multilingual analysis, evidence citations, CRM/ERP correlation, and policy grounding."
          action={
            <Button
              variant="primary"
              loading={busyAction === 'demo_telugu'}
              onClick={() => void runTeluguDemo(false)}
            >
              Run Telugu-English Demo Scenario
            </Button>
          }
        />
      </Panel>
    );
  }

  const { interaction, segments, evidence, correlation, policyEvaluation, analysis, decision, actions } =
    bundle;

  const evidenceById = new Map<string, EvidenceReference>(evidence.map((e) => [e.evidenceId, e]));

  const renderCitationLinks = (ids: string[]) => {
    if (!ids.length) return null;
    return (
      <div className="flex flex-wrap items-center gap-1.5 mt-2">
        <span className="text-[11px] text-slate-400">Verified Evidence:</span>
        {ids.map((id) => {
          const ev = evidenceById.get(id);
          if (!ev) return null;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (ev.segmentId) {
                  highlightSegment(ev.segmentId);
                  const el = document.getElementById(`seg-row-${ev.segmentId}`);
                  el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className="text-[11px] font-mono text-blue-700 hover:text-blue-900 underline underline-offset-2 cursor-pointer"
              title={ev.excerpt}
            >
              [{ev.label}]
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Interaction Selector & Metadata Header */}
      <Panel className="p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <label htmlFor="ci-select-int" className="text-xs font-medium text-slate-600">
              Interaction:
            </label>
            <select
              id="ci-select-int"
              value={interaction.interactionId}
              onChange={(e) => {
                selectInteraction(e.target.value);
                highlightSegment(null);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
            >
              {interactions.map((b) => (
                <option key={b.interaction.interactionId} value={b.interaction.interactionId}>
                  {b.interaction.customerName || b.interaction.customerRef} — {b.interaction.externalRef}
                </option>
              ))}
            </select>
            <StatusText
              tone={interaction.isSandboxData ? 'warn' : 'ok'}
              label={interaction.isSandboxData ? 'Sandbox Data' : 'Tenant Data'}
            />
            <StatusText
              tone={analysis?.analysisMode === 'live_gemini' ? 'ok' : 'accent'}
              label={
                analysis?.analysisMode === 'live_gemini'
                  ? `Live Gemini (${analysis.modelUsed})`
                  : 'Deterministic Sandbox Analysis'
              }
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              loading={busyAction === `analyze_${interaction.interactionId}`}
              onClick={() => void reanalyzeInteraction(interaction.interactionId, true)}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Re-Analyse (Prefer Live Gemini)
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigate('actions')}>
              Governance &amp; Actions ({actions.length})
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </Panel>

      {/* Human Triage Warning if Applicable */}
      {decision?.requiresHumanTriage && (
        <Banner
          tone="warn"
          title="Human Triage Required"
          message={decision.triageReasons.join(' ')}
        />
      )}

      {/* Split Workspace: Immutable Transcript Left | 7-Layer Intelligence + Context Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (5 cols): Immutable Multilingual Transcript + CRM/ERP + Policy */}
        <div className="xl:col-span-5 space-y-5">
          <Panel>
            <SectionHeader
              title="Immutable Multilingual Transcript"
              description={`Primary: ${interaction.languageSummary.primaryLanguage.toUpperCase()} · Styles: ${interaction.languageSummary.codeMixedStyles.join(', ')} · Switches: ${interaction.languageSummary.languageSwitchCount}`}
              action={
                <div className="flex items-center border border-slate-200 rounded-md overflow-hidden text-[11px]">
                  {(['original', 'redacted', 'normalized'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTranscriptView(mode)}
                      className={`px-2.5 py-1 capitalize cursor-pointer ${
                        transcriptView === mode
                          ? 'bg-slate-900 text-white font-medium'
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              }
            />
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {segments.map((seg) => {
                const isHighlighted = highlightedSegmentId === seg.segmentId;
                const displayBody =
                  transcriptView === 'original'
                    ? seg.originalText
                    : transcriptView === 'redacted'
                      ? seg.redactedText
                      : seg.normalizedText;
                return (
                  <div
                    id={`seg-row-${seg.segmentId}`}
                    key={seg.segmentId}
                    className={`px-4 py-3.5 transition-colors ${
                      isHighlighted ? 'bg-blue-50/90 border-l-2 border-l-blue-700' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mb-1">
                      <span className="font-semibold text-slate-800">{seg.speakerLabel}</span>
                      <span className="font-mono">
                        {seg.segmentId} · {Math.floor(seg.startMs / 1000)}s ·{' '}
                        {seg.detectedLanguage.toUpperCase()} ({seg.communicationStyle})
                      </span>
                    </div>
                    <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {displayBody}
                    </p>
                    {transcriptView === 'original' && seg.translationText && (
                      <p className="mt-1.5 text-[11px] text-slate-500 border-l-2 border-slate-200 pl-2.5">
                        Normalized note: {seg.translationText}
                      </p>
                    )}
                    {(seg.redactionCount > 0 || seg.promptInjectionFlagged || seg.isUncertain) && (
                      <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]">
                        {seg.redactionCount > 0 && (
                          <StatusText
                            tone="warn"
                            label={`${seg.redactionCount} sensitive item(s) redacted for AI`}
                          />
                        )}
                        {seg.promptInjectionFlagged && (
                          <StatusText tone="error" label="Prompt-injection isolated as data" />
                        )}
                        {seg.isUncertain && (
                          <StatusText tone="warn" label="Low confidence segment" />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* CRM / ERP Verified Correlation Panel */}
          <Panel>
            <SectionHeader
              title="CRM & ERP Context Correlation (Sandbox)"
              description="Strict verified-ID matching only. Name-only auto-linking is prohibited."
            />
            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Correlation Status</span>
                <StatusText
                  tone={
                    correlation?.matchStatus === 'matched_verified'
                      ? 'ok'
                      : correlation?.matchStatus === 'ambiguous_needs_review'
                        ? 'warn'
                        : 'neutral'
                  }
                  label={formatLabel(correlation?.matchStatus || 'not_found')}
                />
              </div>

              {correlation?.crmRecord && (
                <div className="rounded-md border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <Database className="w-3.5 h-3.5 text-blue-700" />
                    <span>
                      {correlation.crmRecord.systemName}: {correlation.crmRecord.customerId}
                    </span>
                  </div>
                  <p className="text-slate-700">
                    {correlation.crmRecord.customerName} · {correlation.crmRecord.region} ·{' '}
                    {correlation.crmRecord.accountStatus}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    Verified via {correlation.matchedIdentifierType}={correlation.matchedIdentifierValue}{' '}
                    · Open Cases: {correlation.crmRecord.existingCases.length}
                  </p>
                </div>
              )}

              {correlation?.erpRecords.map((erp) => (
                <div
                  key={erp.recordId}
                  className="rounded-md border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 font-mono">
                      {erp.systemName}: {erp.applicationId}
                    </span>
                    <StatusText
                      tone={erp.slaBreached ? 'error' : 'ok'}
                      label={erp.slaBreached ? 'SLA Breached' : 'Within SLA'}
                    />
                  </div>
                  <p className="text-slate-700">
                    {erp.productName} · Status: <strong>{erp.operationalStatus}</strong>
                  </p>
                  <p className="text-[11px] text-slate-600">{erp.documentVerificationState}</p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    Elapsed: {erp.elapsedHoursSinceUpdate}h vs Target SLA: {erp.slaTargetHours}h
                  </p>
                </div>
              ))}

              {correlation?.ambiguousCandidates && correlation.ambiguousCandidates.length > 0 && (
                <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3.5 space-y-1.5">
                  <p className="font-semibold text-amber-950">
                    Ambiguous Name Candidates (Auto-Link Blocked)
                  </p>
                  {correlation.ambiguousCandidates.map((c) => (
                    <p key={c.customerId} className="text-[11px] text-amber-900 font-mono">
                      • {c.customerId} — {c.customerName} ({c.region})
                    </p>
                  ))}
                </div>
              )}

              {correlation?.contradictions.map((c, i) => (
                <div
                  key={i}
                  className="rounded-md border border-amber-200 bg-amber-50/60 p-3 text-amber-950 leading-relaxed"
                >
                  {c}
                </div>
              ))}
            </div>
          </Panel>

          {/* Policy Evaluation & Version Governance */}
          <Panel>
            <SectionHeader
              title="Company Policy Evaluation"
              description="Only approved policies within effective dates are applied."
            />
            <div className="p-5 space-y-3 text-xs">
              {policyEvaluation?.appliedPolicies.map((p) => (
                <div
                  key={`${p.docId}-${p.clauseId}`}
                  className="rounded-md border border-slate-200/90 p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 font-mono">
                      <BookOpen className="w-3.5 h-3.5 inline mr-1.5 text-emerald-700" />
                      {p.docId} v{p.version} §{p.clauseId}
                    </span>
                    <StatusText tone="ok" label="Approved & Active" />
                  </div>
                  <p className="text-slate-600 leading-relaxed">{p.excerpt}</p>
                </div>
              ))}

              {policyEvaluation?.conflicts.map((conf) => (
                <div
                  key={conf.conflictId}
                  className="rounded-md border border-red-200 bg-red-50/80 p-3 text-red-900 space-y-1"
                >
                  <p className="font-semibold">Policy Conflict — Human Review Required</p>
                  <p>{conf.description}</p>
                </div>
              ))}

              {policyEvaluation?.missingPolicyGaps.map((gap, i) => (
                <div
                  key={i}
                  className="rounded-md border border-amber-200 bg-amber-50/70 p-3 text-amber-950"
                >
                  {gap}
                </div>
              ))}

              {policyEvaluation && policyEvaluation.skippedNonActivePolicies.length > 0 && (
                <div className="pt-2 border-t border-slate-200/80">
                  <p className="text-[11px] font-medium text-slate-500 mb-1.5">
                    Excluded Non-Active Policy Versions (Verified Skipped):
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-500 font-mono">
                    {policyEvaluation.skippedNonActivePolicies.map((sk) => (
                      <li key={`${sk.docId}-${sk.version}`}>
                        • {sk.docId} v{sk.version} — skipped ({sk.reason})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Panel>
        </div>

        {/* RIGHT COLUMN (7 cols): Department Routing + 7-Layer Intelligence */}
        <div className="xl:col-span-7 space-y-5">
          {/* Executive Summary & Department Routing Decision */}
          <Panel>
            <SectionHeader
              title="Department Classification & Routing Decision"
              description="Config-driven routing grounded in verified transcript, CRM/ERP, and approved policy evidence."
            />
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-800 leading-relaxed">{analysis?.executiveSummary}</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="rounded-md border border-slate-200/90 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] text-slate-500">Owning Department</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {decision?.departmentName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{decision?.suggestedQueue}</p>
                </div>
                <div className="rounded-md border border-slate-200/90 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] text-slate-500">Lead vs Support Classification</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {analysis?.requirement.isSalesLead
                      ? 'Sales Lead'
                      : 'Not a Sales Lead'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Category: {formatLabel(analysis?.requirement.category || '')}
                  </p>
                </div>
                <div className="rounded-md border border-slate-200/90 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] text-slate-500">Priority &amp; Policy SLA</p>
                  <p className="mt-1 text-sm font-bold text-slate-900 uppercase">
                    {decision?.priority} · {decision?.slaTargetHours}h SLA
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Confidence: {Math.round((analysis?.confidenceScore || 0) * 100)}%
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-slate-200/80 p-3.5 text-slate-700 leading-relaxed">
                <strong className="text-slate-900">Routing Rationale: </strong>
                {decision?.rationale}
                {decision && renderCitationLinks(decision.evidenceIds)}
              </div>
            </div>
          </Panel>

          {/* 7-Layer Post-Interaction Intelligence Breakdown */}
          {analysis && (
            <Panel>
              <SectionHeader
                title="Structured 7-Layer Intelligence"
                description={`Every claim is separated by source classification and validated against ${evidence.length} verified evidence references (${analysis.unverifiedClaimsStripped} unverified citations stripped).`}
              />
              <div className="divide-y divide-slate-200/80 text-xs">
                {/* A. Requirement */}
                <div className="p-5 space-y-1.5">
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-blue-700" />
                    A. Requirement Intelligence
                  </p>
                  <p className="text-slate-800">{analysis.requirement.primaryRequirement}</p>
                  <p className="text-slate-600">
                    <strong>Problem:</strong> {analysis.requirement.problemToSolve}
                  </p>
                  <p className="text-slate-600">
                    <strong>Assistance Needed:</strong> {analysis.requirement.assistanceNeeded}
                  </p>
                  {renderCitationLinks(analysis.requirement.evidenceIds)}
                </div>

                {/* B. Intent & C. Outcome */}
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <p className="font-semibold text-slate-900">B. Intent Intelligence</p>
                    <p className="text-slate-800 font-mono text-[11px]">
                      {analysis.intent.primaryIntent}
                    </p>
                    <p className="text-slate-600">{analysis.intent.customerObjective}</p>
                    <ul className="text-[11px] text-slate-500 space-y-1 pt-1">
                      {analysis.intent.unresolvedNeeds.map((n, i) => (
                        <li key={i}>• Unresolved: {n}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-semibold text-slate-900">C. Outcome Intelligence</p>
                    <StatusText
                      tone={analysis.outcome.status === 'resolved' ? 'ok' : 'warn'}
                      label={formatLabel(analysis.outcome.status)}
                    />
                    <ul className="text-[11px] text-slate-600 space-y-1 pt-1">
                      {analysis.outcome.unresolvedItems.map((item, i) => (
                        <li key={i}>• Open: {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* D. Commitments */}
                <div className="p-5 space-y-2">
                  <p className="font-semibold text-slate-900">D. Commitment Intelligence</p>
                  {analysis.commitments.length === 0 ? (
                    <p className="text-slate-500">No explicit commitments recorded.</p>
                  ) : (
                    analysis.commitments.map((c, i) => (
                      <div
                        key={i}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border border-slate-200/80 p-3"
                      >
                        <div>
                          <p className="text-slate-800">{c.statement}</p>
                          <p className="text-[11px] text-slate-500">
                            Party: {formatLabel(c.party)}
                            {c.dueDateMentioned ? ` · SLA: ${c.dueDateMentioned}` : ''}
                          </p>
                        </div>
                        <StatusText
                          tone={
                            c.status === 'verifiably_missed'
                              ? 'error'
                              : c.status === 'fulfilled'
                                ? 'ok'
                                : 'warn'
                          }
                          label={formatLabel(c.status)}
                        />
                      </div>
                    ))
                  )}
                </div>

                {/* E. Customer Pulse Signals (Observable Only) */}
                <div className="p-5 space-y-2">
                  <p className="font-semibold text-slate-900">
                    E. Customer Pulse Signals (Observable Evidence Only)
                  </p>
                  {analysis.customerPulseSignals.map((sig, i) => (
                    <div key={i} className="rounded-md border border-slate-200/80 p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">
                          {formatLabel(sig.signalType)}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {formatLabel(sig.classification)}
                        </span>
                      </div>
                      <p className="text-slate-600">{sig.summary}</p>
                      {sig.directQuote && (
                        <p className="text-[11px] text-slate-500 italic">
                          &ldquo;{sig.directQuote}&rdquo;
                        </p>
                      )}
                      {sig.evidenceId && renderCitationLinks([sig.evidenceId])}
                    </div>
                  ))}
                </div>

                {/* F. Operational Signals & G. Risk / Compliance */}
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <p className="font-semibold text-slate-900">F. Operational Intelligence</p>
                    {analysis.operationalSignals.processBreakdowns.map((b, i) => (
                      <p key={i} className="text-slate-700 leading-relaxed">
                        • {b}
                      </p>
                    ))}
                    {analysis.operationalSignals.trainingOrProcessOpportunities.map((t, i) => (
                      <p key={i} className="text-slate-600 leading-relaxed">
                        • Improvement: {t}
                      </p>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
                      G. Risk &amp; Compliance Indicators
                    </p>
                    {analysis.riskFlags.length === 0 ? (
                      <p className="text-emerald-700 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> No compliance flags raised.
                      </p>
                    ) : (
                      analysis.riskFlags.map((flag) => (
                        <div
                          key={flag.flagId}
                          className="rounded-md border border-amber-200 bg-amber-50/60 p-2.5 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-amber-950 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              {formatLabel(flag.category)}
                            </span>
                            <StatusText
                              tone={flag.severity === 'high' ? 'error' : 'warn'}
                              label={flag.severity.toUpperCase()}
                            />
                          </div>
                          <p className="text-amber-950">{flag.description}</p>
                          <p className="text-[10px] text-amber-800">{flag.disclaimer}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
