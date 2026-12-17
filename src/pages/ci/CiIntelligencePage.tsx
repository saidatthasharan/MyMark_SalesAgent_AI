import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Flag } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { ProposedAction } from '../../types/ci';
import {
  Banner,
  Button,
  CollapsibleSection,
  ConfirmDialog,
  EmptyState,
  HelpTooltip,
  Panel,
  SectionHeader,
  StatusText,
  formatLabel,
  formatShortDate,
} from '../../components/ui/Primitives';
import {
  CONTEXTUAL_HELP,
  getActionButtonLabel,
  getActionDestinationLabel,
  getActionStatusMeta,
  getBusinessConversationStatus,
  getChannelLabel,
  getCustomerMatchMeta,
  getLanguageDisplayName,
  getPriorityMeta,
  getSentimentMeta,
  getSourceSupportMeta,
} from '../../lib/businessLabels';

export function CiIntelligencePage() {
  const {
    workspace,
    selectedInteractionId,
    setSelectedInteractionId,
    navigateToInbox,
    navigateToActions,
    busyAction,
    analyseInteraction,
    updateReviewStatus,
    decideAction,
  } = useCi();

  const [pendingDecision, setPendingDecision] = useState<{
    action: ProposedAction;
    decision: 'approve' | 'reject';
  } | null>(null);

  const interaction = useMemo(() => {
    if (!workspace || workspace.interactions.length === 0) return null;
    return (
      workspace.interactions.find((i) => i.interactionId === selectedInteractionId) ??
      workspace.interactions[0]
    );
  }, [workspace, selectedInteractionId]);

  const analysis = interaction && workspace ? workspace.analyses[interaction.interactionId] : undefined;

  const relatedActions = useMemo(() => {
    if (!workspace || !interaction) return [];
    return workspace.actions.filter((a) => a.interactionId === interaction.interactionId);
  }, [workspace, interaction]);

  const attentionItems = useMemo(() => {
    if (!interaction || !analysis) return [];
    const items: { label: string; detail: string; tone: 'error' | 'warn' }[] = [];

    if (interaction.correlation.status !== 'matched_verified_id') {
      const m = getCustomerMatchMeta(interaction.correlation.status);
      items.push({ label: m.label, detail: m.explanation, tone: m.tone === 'error' ? 'error' : 'warn' });
    }
    for (const risk of analysis.identifiedRisks ?? []) {
      items.push({
        label: risk.title,
        detail: `${risk.description}${risk.evidenceIds.length ? ` Evidence: ${risk.evidenceIds.join(', ')}` : ' Evidence is awaiting confirmation.'}`,
        tone: risk.severity === 'critical' || risk.severity === 'high' ? 'error' : 'warn',
      });
    }
    if (analysis.policyEvaluation.conflicts.length > 0) {
      items.push({
        label: 'Business rule conflict detected',
        detail: `${analysis.policyEvaluation.conflicts.length} guideline conflict needs human judgement before acting.`,
        tone: 'error',
      });
    }
    if (analysis.policyEvaluation.policyGapDetected) {
      items.push({
        label: 'Missing business guideline',
        detail:
          analysis.policyEvaluation.policyGapMessage ||
          'No active company rule covers this scenario. Review manually before responding.',
        tone: 'warn',
      });
    }
    if (analysis.isAmbiguousCategory) {
      items.push({
        label: 'Conversation topic needs confirmation',
        detail:
          'This conversation did not clearly match a standard category, so a team member should confirm routing.',
        tone: 'warn',
      });
    }
    if (analysis.multilingual.lowConfidenceSegments.length > 0) {
      items.push({
        label: 'Part of the audio transcript was unclear',
        detail: `${analysis.multilingual.lowConfidenceSegments.length} part(s) of the recording had lower clarity. Check the original transcript below.`,
        tone: 'warn',
      });
    }
    if (interaction.promptInjectionDetected) {
      items.push({
        label: 'Unusual instruction text detected in message',
        detail:
          'The message contained text attempting to override system rules. Automated actions were safely restricted.',
        tone: 'error',
      });
    }

    return items;
  }, [interaction, analysis]);

  if (!workspace) return null;

  if (!interaction) {
    return (
      <Panel>
        <EmptyState
          title="Select a conversation to view insights"
          description="Open any analysed conversation from Customer Conversations to read the summary, customer concerns and recommended next steps."
          action={
            <Button variant="primary" size="sm" onClick={() => navigateToInbox()}>
              Go to Customer Conversations
            </Button>
          }
        />
      </Panel>
    );
  }

  const businessStatus = getBusinessConversationStatus(interaction);
  const matchMeta = getCustomerMatchMeta(interaction.correlation.status);
  const customerDisplayName =
    interaction.correlation.crmRecord?.fullName ||
    interaction.identityClaims.claimedName ||
    'Unidentified customer';

  const handleConfirmDecision = async (reason?: string) => {
    if (!pendingDecision) return;
    await decideAction(pendingDecision.action.actionId, pendingDecision.decision, reason);
    setPendingDecision(null);
  };

  return (
    <div className="space-y-5">
      {/* Header + Conversation Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigateToInbox()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Customer Conversations
          </button>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Conversation Insights</h1>
          <p className="text-sm text-slate-600">
            A clear summary of what happened, why it matters, and what your team should do next.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {workspace.interactions.length > 1 && (
            <select
              aria-label="Switch conversation"
              value={interaction.interactionId}
              onChange={(e) => setSelectedInteractionId(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-700 focus:outline-none max-w-[260px]"
            >
              {workspace.interactions.map((item) => (
                <option key={item.interactionId} value={item.interactionId}>
                  {(item.correlation.crmRecord?.fullName ||
                    item.identityClaims.claimedName ||
                    item.externalInteractionId) +
                    ' · ' +
                    item.externalInteractionId}
                </option>
              ))}
            </select>
          )}
          <Button
            variant={interaction.reviewStatus === 'reviewed' ? 'secondary' : 'primary'}
            size="sm"
            loading={busyAction === `review_${interaction.interactionId}`}
            onClick={() => void updateReviewStatus(interaction.interactionId, 'reviewed')}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {interaction.reviewStatus === 'reviewed' ? 'Reviewed' : 'Mark as reviewed'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={busyAction === `review_${interaction.interactionId}`}
            onClick={() => void updateReviewStatus(interaction.interactionId, 'escalated')}
          >
            <Flag className="w-3.5 h-3.5" />
            Escalate
          </Button>
        </div>
      </div>

      {/* At-a-Glance Summary Bar */}
      <Panel className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              Customer
              <HelpTooltip label="Customer matching" explanation={CONTEXTUAL_HELP.customerMatching} />
            </p>
            <p className="text-sm font-semibold text-slate-900 mt-1">{customerDisplayName}</p>
            <div className="mt-0.5">
              <StatusText tone={matchMeta.tone} label={matchMeta.label} />
            </div>
          </div>

          <div>
            <p className="text-xs text-slate-500">Conversation</p>
            <p className="text-sm font-medium text-slate-900 mt-1">
              {getChannelLabel(interaction.channel)}
            </p>
            <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
              {formatShortDate(interaction.ingestedAt)}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              Customer Sentiment
              <HelpTooltip label="Customer sentiment" explanation={CONTEXTUAL_HELP.sentiment} />
            </p>
            {analysis ? (
              <div className="mt-1 space-y-0.5">
                <StatusText
                  tone={getSentimentMeta(analysis.sentiment.label).tone}
                  label={getSentimentMeta(analysis.sentiment.label).label}
                />
                <p className="text-xs text-slate-500">
                  {getPriorityMeta(analysis.urgency).label} priority
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-400 mt-1">Awaiting analysis</p>
            )}
          </div>

          <div>
            <p className="text-xs text-slate-500">Suggested Team</p>
            <p className="text-sm font-medium text-slate-900 mt-1">
              {analysis?.routingDecision.departmentName || 'Pending analysis'}
            </p>
            {analysis && (
              <p className="text-xs text-slate-500 mt-0.5">
                {getLanguageDisplayName(analysis.multilingual.primaryLanguage)} conversation
              </p>
            )}
          </div>

          <div>
            <p className="text-xs text-slate-500">Review Status</p>
            <div className="mt-1">
              <StatusText tone={businessStatus.tone} label={businessStatus.label} />
            </div>
            <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
              Ref: {interaction.externalInteractionId}
            </p>
          </div>
        </div>
      </Panel>

      {/* If not yet analysed */}
      {!analysis ? (
        <Panel>
          <EmptyState
            title="This conversation has not been analysed yet"
            description="Run analysis to extract a plain-English summary, customer concerns, commitments and recommended next steps."
            action={
              <Button
                variant="primary"
                size="md"
                loading={busyAction === `analyse_${interaction.interactionId}`}
                onClick={() => void analyseInteraction(interaction.interactionId)}
              >
                Analyse conversation now
              </Button>
            }
          />
        </Panel>
      ) : (
        <>
          {/* Natural 6-Step Reading Sequence */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left 7 columns: Steps 1–4 */}
            <div className="lg:col-span-7 space-y-5">
              {/* Step 1: What happened? */}
              <Panel>
                <SectionHeader
                  title="1. What happened in the conversation?"
                  description="Plain-English summary based on the recorded conversation."
                />
                <div className="p-5 space-y-3">
                  <p className="text-sm font-semibold text-slate-900 leading-snug">
                    {analysis.brief.headline}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {analysis.brief.executiveSummary}
                  </p>
                  {analysis.keyDiscussionPoints.length > 0 && (
                    <div className="pt-2 border-t border-slate-100">
                      <p className="text-xs font-medium text-slate-700 mb-1.5">Key topics covered</p>
                      <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                        {analysis.keyDiscussionPoints.map((pt, idx) => (
                          <li key={idx}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </Panel>

              {/* Step 2: What did the customer want? */}
              <Panel>
                <SectionHeader
                  title="2. What did the customer want?"
                  description="Requests clearly stated by the customer versus AI interpretation."
                />
                <div className="divide-y divide-slate-200/80">
                  <div className="px-5 py-3.5">
                    <p className="text-xs font-medium text-slate-500">Main goal</p>
                    <p className="text-xs text-slate-900 mt-1 leading-relaxed">
                      {analysis.customerIntent}
                    </p>
                  </div>
                  {analysis.explicitRequirements.length > 0 ? (
                    analysis.explicitRequirements.map((req, idx) => {
                      const src = getSourceSupportMeta(req.classification);
                      return (
                        <div key={idx} className="px-5 py-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <StatusText tone={src.tone} label={src.label} />
                            {req.evidenceId && (
                              <span className="text-[11px] font-mono text-slate-400">
                                Excerpt {req.evidenceId}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-800 leading-relaxed">{req.text}</p>
                        </div>
                      );
                    })
                  ) : (
                    <div className="px-5 py-3.5 text-xs text-slate-600">
                      {analysis.requirement.summary}
                    </div>
                  )}
                </div>
              </Panel>

              {/* Step 3: What concerns were raised? */}
              <Panel>
                <SectionHeader
                  title="3. What concerns were raised?"
                  description="Issues, complaints, or unanswered questions mentioned during the conversation."
                />
                <div className="divide-y divide-slate-200/80">
                  {analysis.painPoints.length === 0 &&
                  analysis.unresolvedQuestions.length === 0 &&
                  analysis.escalationSignals.length === 0 ? (
                    <div className="px-5 py-4 text-xs text-slate-600">
                      No major customer concerns or unresolved complaints were detected.
                    </div>
                  ) : (
                    <>
                      {analysis.painPoints.map((pt, idx) => {
                        const src = getSourceSupportMeta(pt.classification);
                        return (
                          <div key={`pain_${idx}`} className="px-5 py-3.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <StatusText tone="error" label={`Customer concern · ${src.label}`} />
                              {pt.evidenceId && (
                                <span className="text-[11px] font-mono text-slate-400">
                                  Excerpt {pt.evidenceId}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-800 leading-relaxed">{pt.text}</p>
                          </div>
                        );
                      })}
                      {analysis.escalationSignals.map((sig, idx) => (
                        <div key={`esc_${idx}`} className="px-5 py-3.5 space-y-1">
                          <StatusText tone="warn" label="Escalation signal" />
                          <p className="text-xs text-slate-800 leading-relaxed">{sig.text}</p>
                        </div>
                      ))}
                      {analysis.unresolvedQuestions.map((q, idx) => (
                        <div key={`unres_${idx}`} className="px-5 py-3.5 space-y-1">
                          <StatusText tone="accent" label="Open question" />
                          <p className="text-xs text-slate-800 leading-relaxed">{q}</p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </Panel>

              {/* Step 4: What commitments were made? */}
              <Panel>
                <SectionHeader
                  title="4. What commitments were made?"
                  description="Promises, follow-ups or deadlines discussed by either side."
                />
                {analysis.commitments.length === 0 ? (
                  <div className="px-5 py-4 text-xs text-slate-600">
                    No formal deadlines or promises were identified in this conversation.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/80">
                    {analysis.commitments.map((c) => {
                      const statusLabel =
                        c.status === 'breached_verified'
                          ? { label: 'Overdue — confirmed in records', tone: 'error' as const }
                          : c.status === 'fulfilled'
                            ? { label: 'Completed', tone: 'ok' as const }
                            : c.status === 'needs_verification'
                              ? { label: 'Needs confirmation', tone: 'warn' as const }
                              : { label: 'Open commitment', tone: 'accent' as const };
                      const src = getSourceSupportMeta(c.classification);

                      return (
                        <div key={c.commitmentId} className="px-5 py-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <StatusText tone={statusLabel.tone} label={statusLabel.label} />
                            <span className="text-[11px] text-slate-500">
                              {c.commitmentType === 'customer_requested_deadline' ? 'Requested by the customer (for your team)' : c.commitmentType === 'customer_promise' ? 'Promised by the customer' : c.commitmentType === 'sla_obligation' ? 'Service-level obligation' : `Promised by ${c.promisedBy === 'company' ? 'your team' : 'the customer'}`} ·{' '}
                              {src.label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-800 leading-relaxed">{c.description}</p>
                          {(c.requestedDeadline || c.slaHours) && (
                            <p className="text-[11px] text-slate-500">
                              {c.requestedDeadline ? `Requested timing: ${c.requestedDeadline}` : ''}
                              {c.requestedDeadline && c.slaHours ? ' · ' : ''}
                              {c.slaHours ? `Service target: ${c.slaHours} hours` : ''}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Panel>
            </div>

            {/* Right 5 columns: Steps 5–6 */}
            <div className="lg:col-span-5 space-y-5">
              {/* Step 5: What needs attention? */}
              <Panel>
                <SectionHeader
                  title="5. What needs attention?"
                  description="Checks that require human confirmation before taking action."
                />
                {attentionItems.length === 0 ? (
                  <div className="px-5 py-4 text-xs text-emerald-700 font-medium">
                    No blockers detected — customer details and active rules look consistent.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/80">
                    {attentionItems.map((item, idx) => (
                      <div key={idx} className="px-5 py-3.5 space-y-1">
                        <StatusText tone={item.tone} label={item.label} />
                        <p className="text-xs text-slate-600 leading-relaxed">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
                {interaction.correlation.candidates.length > 0 && (
                  <div className="px-5 py-3.5 border-t border-slate-200/80 bg-slate-50/60 space-y-2">
                    <p className="text-xs font-semibold text-slate-900">
                      Possible customer records found
                    </p>
                    {interaction.correlation.candidates.map((cand) => (
                      <div key={cand.customerId} className="text-xs text-slate-700">
                        <span className="font-medium text-slate-900">{cand.fullName}</span> ·{' '}
                        <span className="font-mono text-[11px]">{cand.customerId}</span> ·{' '}
                        {cand.region}
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              {/* Step 6: What do we recommend doing next? */}
              <Panel>
                <SectionHeader
                  title="6. What do we recommend doing next?"
                  description="Suggested actions with clear human approval before syncing."
                  action={
                    <HelpTooltip
                      label="Recommended actions"
                      explanation={CONTEXTUAL_HELP.recommendedAction}
                    />
                  }
                />
                <div className="p-5 space-y-3 border-b border-slate-200/80">
                  <p className="text-xs font-medium text-slate-900 leading-relaxed">
                    {analysis.brief.recommendedNextStep}
                  </p>
                  {analysis.recommendedNextActions.length > 0 && (
                    <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                      {analysis.recommendedNextActions.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {relatedActions.length > 0 && (
                  <div className="divide-y divide-slate-200/80">
                    {relatedActions.map((action) => {
                      const statusMeta = getActionStatusMeta(action);
                      const canDecide = action.status === 'proposed';
                      return (
                        <div key={action.actionId} className="px-5 py-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900">{action.title}</p>
                            <StatusText tone={statusMeta.tone} label={statusMeta.label} />
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {action.description}
                          </p>
                          {action.destinationSystemType !== 'internal' && (
                            <p className="text-[11px] text-slate-500">
                              Destination: {getActionDestinationLabel(action)}
                            </p>
                          )}
                          {action.blockedReason && (
                            <p className="text-[11px] text-red-700">{action.blockedReason}</p>
                          )}
                          {action.externalReferenceId && (
                            <p className="text-[11px] font-mono text-emerald-700">
                              Reference: {action.externalReferenceId}
                            </p>
                          )}
                          {canDecide && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <Button
                                variant="primary"
                                size="sm"
                                loading={busyAction === `action_${action.actionId}`}
                                onClick={() =>
                                  setPendingDecision({ action, decision: 'approve' })
                                }
                              >
                                {getActionButtonLabel(action)}
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={busyAction === `action_${action.actionId}`}
                                onClick={() =>
                                  setPendingDecision({ action, decision: 'reject' })
                                }
                              >
                                Decline
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="px-5 py-3 border-t border-slate-200/80 bg-slate-50/50 flex justify-end">
                  <Button variant="ghost" size="sm" onClick={() => navigateToActions('all')}>
                    Manage all recommended actions
                  </Button>
                </div>
              </Panel>
            </div>
          </div>

          {/* Supporting Evidence & Expandable Advanced Details */}
          <Panel>
            <SectionHeader
              title="Supporting Information & Transcript"
              description="Open any section below to inspect exact customer quotes, business rules or technical details."
              action={<HelpTooltip label="Evidence" explanation={CONTEXTUAL_HELP.evidence} />}
            />

            <CollapsibleSection
              title="Original transcript (sensitive details masked)"
              summary={`${interaction.segments.length} message${interaction.segments.length === 1 ? '' : 's'} · ${interaction.totalPiiRedactions} personal detail${interaction.totalPiiRedactions === 1 ? '' : 's'} masked`}
            >
              <div className="divide-y divide-slate-100">
                {interaction.segments.map((seg) => (
                  <div key={seg.segmentId} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800">{seg.speakerLabel}</span>
                      <span className="font-mono tabular-nums">
                        {getLanguageDisplayName(seg.detectedLanguage)}
                        {seg.isUncertain ? ' · Low audio clarity' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-slate-800 leading-relaxed">{seg.redactedText}</p>
                    {seg.translationText && seg.detectedLanguage !== 'en' && (
                      <p className="text-xs text-slate-500 italic leading-relaxed">
                        English meaning: {seg.translationText}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </CollapsibleSection>

            <CollapsibleSection
              title="Supporting excerpts & verified records"
              summary={`${analysis.evidenceReferences.length} verified reference${analysis.evidenceReferences.length === 1 ? '' : 's'} supporting this summary`}
            >
              {analysis.evidenceReferences.length === 0 ? (
                <p className="text-xs text-slate-500">No supporting excerpts attached.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {analysis.evidenceReferences.map((ev) => {
                    const src = getSourceSupportMeta(ev.classification);
                    return (
                      <div key={ev.evidenceId} className="py-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <StatusText tone={src.tone} label={src.label} />
                          <span className="font-mono text-[11px] text-slate-400">
                            {ev.evidenceId} · {formatLabel(ev.sourceType)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">“{ev.quote}”</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CollapsibleSection>

            <CollapsibleSection
              title="AI reasoning & language understanding"
              summary={`Primary language: ${getLanguageDisplayName(analysis.multilingual.primaryLanguage)} · Clarity ${Math.round(analysis.multilingual.averageTranscriptConfidence * 100)}%`}
            >
              <div className="space-y-2.5 text-xs text-slate-700">
                <p>{analysis.multilingual.languageReasoning}</p>
                <p className="text-slate-600">
                  <span className="font-medium text-slate-800">Routing rationale:</span>{' '}
                  {analysis.routingDecision.rationale}
                </p>
                <p className="text-slate-600">
                  <span className="font-medium text-slate-800">Sentiment basis:</span>{' '}
                  {analysis.sentiment.basis}
                </p>
                {analysis.multilingual.glossaryTermsPreserved.length > 0 && (
                  <p className="text-slate-600">
                    <span className="font-medium text-slate-800">Business terms recognised:</span>{' '}
                    {analysis.multilingual.glossaryTermsPreserved.join(', ')}
                  </p>
                )}
              </div>
            </CollapsibleSection>

            <CollapsibleSection
              title="Business rules evaluated"
              summary={`${analysis.policyEvaluation.appliedPolicies.length} active rule${analysis.policyEvaluation.appliedPolicies.length === 1 ? '' : 's'} checked`}
            >
              {analysis.policyEvaluation.appliedPolicies.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No specific business rules matched this conversation.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {analysis.policyEvaluation.appliedPolicies.map((pol) => (
                    <div key={`${pol.docId}_${pol.clauseId}`} className="py-3 space-y-1">
                      <p className="text-xs font-semibold text-slate-900">
                        {pol.title} ({pol.version})
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">{pol.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </CollapsibleSection>

            <CollapsibleSection
              title="Advanced technical details"
              summary="For administrators and IT support teams"
            >
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div>
                  <dt className="text-slate-500">Internal Interaction ID</dt>
                  <dd className="font-mono text-slate-800 mt-0.5 break-all">
                    {interaction.interactionId}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Analysis Engine</dt>
                  <dd className="font-mono text-slate-800 mt-0.5">
                    {analysis.modelUsed} ({analysis.pipelineVersion})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Customer Match Rule</dt>
                  <dd className="text-slate-800 mt-0.5">{interaction.correlation.linkedByRule}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Evidence Verification</dt>
                  <dd className="text-slate-800 mt-0.5">
                    {analysis.evidenceVerificationPassed
                      ? 'Passed'
                      : 'Flagged for manual review'}
                    {analysis.unverifiedClaimsStripped > 0
                      ? ` (${analysis.unverifiedClaimsStripped} unsupported claim removed)`
                      : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Source Provider</dt>
                  <dd className="text-slate-800 mt-0.5">{interaction.sourceProvider}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Transcript Fingerprint (SHA-256)</dt>
                  <dd className="font-mono text-[11px] text-slate-600 mt-0.5 truncate">
                    {interaction.rawTranscriptSha256}
                  </dd>
                </div>
              </dl>
            </CollapsibleSection>
          </Panel>
        </>
      )}

      {/* Confirmation dialog for approving or declining inline recommended actions */}
      <ConfirmDialog
        open={Boolean(pendingDecision)}
        onClose={() => setPendingDecision(null)}
        onConfirm={(reason) => void handleConfirmDecision(reason)}
        title={
          pendingDecision?.decision === 'approve'
            ? 'Confirm recommended action'
            : 'Decline recommended action'
        }
        description={
          pendingDecision?.decision === 'approve'
            ? `Are you sure you want to proceed with "${pendingDecision.action.title}"? ${
                pendingDecision.action.destinationSystemType !== 'internal'
                  ? `This will send the approved summary to ${getActionDestinationLabel(pendingDecision.action)}.`
                  : 'This will confirm the internal follow-up task.'
              }`
            : `Declining "${pendingDecision?.action.title ?? ''}" will cancel this suggestion and record your decision in the activity history.`
        }
        confirmLabel={
          pendingDecision
            ? pendingDecision.decision === 'approve'
              ? getActionButtonLabel(pendingDecision.action)
              : 'Decline action'
            : 'Confirm'
        }
        confirmVariant={pendingDecision?.decision === 'reject' ? 'danger' : 'primary'}
        loading={Boolean(
          pendingDecision && busyAction === `action_${pendingDecision.action.actionId}`
        )}
        requireReason={pendingDecision?.decision === 'reject'}
        reasonLabel="Reason for declining (optional)"
        reasonPlaceholder="e.g. Already resolved directly with the customer"
      />
    </div>
  );
}
