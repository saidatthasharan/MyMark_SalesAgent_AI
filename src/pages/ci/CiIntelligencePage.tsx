import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { FactClassification } from '../../types/ci';
import {
  Banner,
  Button,
  EmptyState,
  formatLabel,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

function classificationLabel(c: FactClassification): { label: string; tone: 'ok' | 'accent' | 'warn' | 'neutral' } {
  switch (c) {
    case 'customer_stated':
      return { label: 'Customer-Stated', tone: 'ok' };
    case 'agent_stated':
      return { label: 'Agent-Stated', tone: 'neutral' };
    case 'verified_external_system':
    case 'crm_verified':
    case 'erp_verified':
      return { label: 'Verified External System', tone: 'accent' };
    case 'policy_rule':
      return { label: 'Approved Policy Rule', tone: 'accent' };
    case 'ai_inferred':
      return { label: 'AI-Inferred', tone: 'warn' };
    case 'human_review_required':
    case 'inferred_needs_confirmation':
    default:
      return { label: 'Human Review Required', tone: 'warn' };
  }
}

export function CiIntelligencePage() {
  const {
    workspace,
    selectedInteractionId,
    setSelectedInteractionId,
    setActiveModule,
    analyseInteraction,
    updateReviewStatus,
    busyAction,
  } = useCi();

  const [highlightedEvidenceId, setHighlightedEvidenceId] = useState<string | null>(null);

  const interactions = workspace?.interactions || [];
  const interaction =
    interactions.find((i) => i.interactionId === selectedInteractionId) ?? interactions[0] ?? null;
  const analysis = interaction ? workspace?.analyses[interaction.interactionId] ?? null : null;

  if (!interaction) {
    return (
      <Panel>
        <EmptyState
          title="No interaction selected"
          description="Ingest a completed interaction or run a multi-industry scenario from Overview to inspect full 15-dimension evidence-backed intelligence."
          action={
            <Button variant="primary" size="sm" onClick={() => setActiveModule('inbox')}>
              Go to Interaction Inbox
            </Button>
          }
        />
      </Panel>
    );
  }

  return (
    <div className="space-y-5">
      {/* Interaction Selector & Human Review Controls */}
      <Panel className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="intel-selector" className="text-xs font-medium text-slate-600">
            Interaction:
          </label>
          <select
            id="intel-selector"
            value={interaction.interactionId}
            onChange={(e) => {
              setSelectedInteractionId(e.target.value);
              setHighlightedEvidenceId(null);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono text-slate-900"
          >
            {interactions.map((item) => (
              <option key={item.interactionId} value={item.interactionId}>
                {item.externalInteractionId} · {formatLabel(item.channel)} ·{' '}
                {item.correlation.crmRecord?.fullName ||
                  item.identityClaims.claimedName ||
                  'Unlinked'}
              </option>
            ))}
          </select>
          <StatusText
            tone={interaction.reviewStatus === 'reviewed' ? 'ok' : 'warn'}
            label={`Review: ${formatLabel(interaction.reviewStatus)}`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={busyAction === `review_${interaction.interactionId}`}
            onClick={() => void updateReviewStatus(interaction.interactionId, 'reviewed')}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Mark Reviewed
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={busyAction === `analyse_${interaction.interactionId}`}
            onClick={() => void analyseInteraction(interaction.interactionId)}
          >
            Re-Run Analysis
          </Button>
          <Button variant="primary" size="sm" onClick={() => setActiveModule('actions')}>
            Review Findings &amp; Handoffs
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </Panel>

      {!analysis ? (
        <Panel>
          <EmptyState
            title="Interaction has not been analysed yet"
            description="Run post-interaction intelligence analysis to generate all 15 dimensions, verified citations, policy checks, and governed handoff proposals."
            action={
              <Button
                variant="primary"
                size="sm"
                loading={busyAction === `analyse_${interaction.interactionId}`}
                onClick={() => void analyseInteraction(interaction.interactionId)}
              >
                Run Intelligence Analysis
              </Button>
            }
          />
        </Panel>
      ) : (
        <>
          {/* Human Review / Ambiguity / Injection Alerts */}
          {(analysis.humanReviewRequired || interaction.promptInjectionDetected) && (
            <Banner
              tone="warn"
              title="Human Verification Flagged"
              message={[
                analysis.isAmbiguousCategory
                  ? 'Category was unclassified (general_review) and requires human confirmation.'
                  : null,
                interaction.correlation.status !== 'matched_verified_id'
                  ? `Customer correlation status: ${formatLabel(interaction.correlation.status)}.`
                  : null,
                interaction.promptInjectionDetected
                  ? `Prompt-injection attempt detected and isolated (${interaction.promptInjectionSignals.join(', ')}).`
                  : null,
              ]
                .filter(Boolean)
                .join(' ')}
            />
          )}

          {/* Executive Brief & Core Metadata */}
          <Panel className="p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">{analysis.brief.headline}</h2>
                <p className="text-xs text-slate-500">
                  {analysis.businessFunction} · Intent: {analysis.customerIntent} · Sentiment:{' '}
                  <span className="font-semibold text-slate-800">
                    {formatLabel(analysis.sentiment.label)} ({analysis.sentiment.score})
                  </span>{' '}
                  · Urgency:{' '}
                  <span className="font-semibold text-slate-800">
                    {analysis.urgency.toUpperCase()}
                  </span>{' '}
                  · Language: {analysis.multilingual.primaryLanguage.toUpperCase()} (
                  {analysis.multilingual.communicationStyle})
                </p>
              </div>
              <div className="text-right text-[11px] font-mono text-slate-500 shrink-0">
                <p>Model: {analysis.modelUsed}</p>
                <p>
                  Citation Gate: {analysis.evidenceVerificationPassed ? 'Verified' : 'Sanitized'} (
                  {analysis.evidenceReferences.length} refs)
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-800 leading-relaxed border-t border-slate-100 pt-3">
              {analysis.brief.executiveSummary}
            </p>
            <p className="text-[11px] text-slate-500">Sentiment basis: {analysis.sentiment.basis}</p>
          </Panel>

          {/* Two-Column Split: 15-Dimension Structured Intelligence vs Redacted Transcript + Evidence Index */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 7 Columns: Structured 15-Dimension Analysis */}
            <div className="lg:col-span-7 space-y-5">
              {/* Key Discussion Points, Pain Points, Requirements, Unresolved Questions */}
              <Panel>
                <SectionHeader
                  title="Extracted Findings & Customer Requirements"
                  description="Click any citation reference to highlight the exact redacted transcript segment or verified system record."
                />
                <div className="p-5 space-y-5 text-xs">
                  <div className="space-y-1.5">
                    <p className="font-semibold text-slate-900">Key Discussion Points</p>
                    <ul className="space-y-1 text-slate-700 leading-relaxed">
                      {analysis.keyDiscussionPoints.map((pt, i) => (
                        <li key={i}>• {pt}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                    <div className="space-y-2">
                      <p className="font-semibold text-slate-900">Customer Pain Points</p>
                      {analysis.painPoints.length === 0 ? (
                        <p className="text-slate-500">None explicitly stated.</p>
                      ) : (
                        analysis.painPoints.map((p, idx) => (
                          <div key={idx} className="space-y-0.5">
                            <p className="text-slate-800 leading-relaxed">• {p.text}</p>
                            <div className="flex items-center gap-2 text-[11px]">
                              <StatusText
                                tone={classificationLabel(p.classification).tone}
                                label={classificationLabel(p.classification).label}
                              />
                              {p.evidenceId && (
                                <button
                                  type="button"
                                  onClick={() => setHighlightedEvidenceId(p.evidenceId!)}
                                  className="font-mono text-blue-700 hover:underline cursor-pointer"
                                >
                                  [{p.evidenceId}]
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="space-y-2">
                      <p className="font-semibold text-slate-900">Explicit Requirements</p>
                      {analysis.explicitRequirements.length === 0 ? (
                        <p className="text-slate-500">None explicitly stated.</p>
                      ) : (
                        analysis.explicitRequirements.map((r, idx) => (
                          <div key={idx} className="space-y-0.5">
                            <p className="text-slate-800 leading-relaxed">• {r.text}</p>
                            <div className="flex items-center gap-2 text-[11px]">
                              <StatusText
                                tone={classificationLabel(r.classification).tone}
                                label={classificationLabel(r.classification).label}
                              />
                              {r.evidenceId && (
                                <button
                                  type="button"
                                  onClick={() => setHighlightedEvidenceId(r.evidenceId!)}
                                  className="font-mono text-blue-700 hover:underline cursor-pointer"
                                >
                                  [{r.evidenceId}]
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Escalation, Dissatisfaction & Unresolved Questions */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-900">Unresolved Questions</p>
                      {analysis.unresolvedQuestions.length === 0 ? (
                        <p className="text-slate-500">No open questions detected.</p>
                      ) : (
                        analysis.unresolvedQuestions.map((q, idx) => (
                          <p key={idx} className="text-slate-700">
                            • {q}
                          </p>
                        ))
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-900">
                        Escalation &amp; Dissatisfaction Signals
                      </p>
                      {analysis.escalationSignals.length === 0 &&
                      analysis.dissatisfactionIndicators.length === 0 ? (
                        <p className="text-slate-500">No explicit escalation or dissatisfaction markers.</p>
                      ) : (
                        [...analysis.escalationSignals, ...analysis.dissatisfactionIndicators]
                          .slice(0, 4)
                          .map((sig, idx) => (
                            <div key={idx} className="text-slate-700">
                              • {sig.text.slice(0, 140)}{' '}
                              {sig.evidenceId && (
                                <button
                                  type="button"
                                  onClick={() => setHighlightedEvidenceId(sig.evidenceId!)}
                                  className="font-mono text-blue-700 hover:underline cursor-pointer"
                                >
                                  [{sig.evidenceId}]
                                </button>
                              )}
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                </div>
              </Panel>

              {/* Commitments & Deadlines */}
              <Panel>
                <SectionHeader
                  title="Commitments, Owners & Requested Deadlines"
                  description="Distinguishes company promises, customer-requested deadlines, and ERP-verified SLA breaches."
                />
                <div className="divide-y divide-slate-100 text-xs">
                  {analysis.commitments.length === 0 ? (
                    <p className="p-5 text-slate-500">No explicit commitments identified.</p>
                  ) : (
                    analysis.commitments.map((c) => (
                      <div key={c.commitmentId} className="p-4 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-slate-900">{c.description}</span>
                          <StatusText
                            tone={c.status === 'breached_verified' ? 'error' : 'warn'}
                            label={formatLabel(c.status)}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                          <span>By: {formatLabel(c.promisedBy)}</span>
                          {c.ownerName && <span>Owner: {c.ownerName}</span>}
                          {c.requestedDeadline && <span>Deadline: {c.requestedDeadline}</span>}
                          <StatusText
                            tone={classificationLabel(c.classification).tone}
                            label={classificationLabel(c.classification).label}
                          />
                          {c.evidenceId && (
                            <button
                              type="button"
                              onClick={() => setHighlightedEvidenceId(c.evidenceId!)}
                              className="font-mono text-blue-700 hover:underline cursor-pointer"
                            >
                              [{c.evidenceId}]
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Panel>

              {/* Policy, Compliance & Recommended Next Actions */}
              <Panel>
                <SectionHeader
                  title="Policy Grounding, Compliance & Recommended Next Actions"
                  description="Only approved, effective policies are applied. Draft, expired, and superseded policies are explicitly skipped."
                />
                <div className="p-5 space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <p className="font-semibold text-slate-900">Applied Approved Policies</p>
                    {analysis.policyEvaluation.appliedPolicies.length === 0 ? (
                      <p className="text-amber-800">
                        {analysis.policyEvaluation.policyGapMessage || 'No approved category policy matched.'}
                      </p>
                    ) : (
                      analysis.policyEvaluation.appliedPolicies.map((p, idx) => (
                        <p key={idx} className="text-slate-700">
                          • <span className="font-mono font-semibold">{p.docId} v{p.version}</span>{' '}
                          (§{p.clauseId} {p.clauseHeading}) — {p.summary}
                        </p>
                      ))
                    )}
                  </div>

                  {analysis.policyEvaluation.skippedPolicies.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1">
                      <p className="font-semibold text-slate-700">Explicitly Skipped Policies</p>
                      {analysis.policyEvaluation.skippedPolicies.map((s, idx) => (
                        <p key={idx} className="text-slate-500">
                          • {s.docId} v{s.version} — Skipped ({formatLabel(s.reason)})
                        </p>
                      ))}
                    </div>
                  )}

                  {analysis.complianceObservations.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1">
                      <p className="font-semibold text-slate-900">Compliance Observations</p>
                      {analysis.complianceObservations.map((obs, idx) => (
                        <p key={idx} className="text-slate-700 flex items-start gap-1.5">
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                          <span>{obs}</span>
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <p className="font-semibold text-slate-900">Recommended Next Actions</p>
                    {analysis.recommendedNextActions.map((act, idx) => (
                      <p key={idx} className="text-slate-700">
                        {idx + 1}. {act}
                      </p>
                    ))}
                  </div>
                </div>
              </Panel>
            </div>

            {/* Right 5 Columns: Redacted Transcript & Verified Evidence Provenance */}
            <div className="lg:col-span-5 space-y-5">
              <Panel>
                <SectionHeader
                  title="Redacted Source Transcript"
                  description={`PII redacted: ${interaction.totalPiiRedactions} · Primary language: ${analysis.multilingual.primaryLanguage.toUpperCase()} (${analysis.multilingual.communicationStyle})`}
                />
                <div className="divide-y divide-slate-100 text-xs">
                  {interaction.segments.map((seg) => {
                    const evId = `EV-${seg.segmentId.toUpperCase()}`;
                    const isHighlighted = highlightedEvidenceId === evId;
                    return (
                      <div
                        key={seg.segmentId}
                        className={`p-4 space-y-1 transition-colors ${
                          isHighlighted ? 'bg-blue-50/80' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-800">{seg.speakerLabel}</span>
                          <span className="font-mono tabular-nums">
                            {evId} · {seg.startSec}s–{seg.endSec}s · {seg.detectedLanguage.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-slate-800 leading-relaxed">{seg.redactedText}</p>
                        {seg.injectionFlagged && (
                          <p className="text-[11px] text-red-700 font-medium">
                            Prompt-injection attempt isolated in this segment.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Panel>

              <Panel>
                <SectionHeader
                  title="Verified Evidence Index (5-Way Provenance)"
                  description="Distinguishes Customer-Stated, Agent-Stated, Verified External System, AI-Inferred, and Human Review Required."
                />
                <div className="divide-y divide-slate-100 text-xs">
                  {analysis.evidenceReferences.map((ev) => {
                    const meta = classificationLabel(ev.classification);
                    const active = highlightedEvidenceId === ev.evidenceId;
                    return (
                      <button
                        key={ev.evidenceId}
                        type="button"
                        onClick={() => setHighlightedEvidenceId(ev.evidenceId)}
                        className={`w-full text-left p-3.5 space-y-1 cursor-pointer transition-colors ${
                          active ? 'bg-blue-50/80' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-900">
                            {ev.evidenceId}
                          </span>
                          <StatusText tone={meta.tone} label={meta.label} />
                        </div>
                        <p className="text-slate-600 leading-relaxed">{ev.quote}</p>
                      </button>
                    );
                  })}
                </div>
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
