import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FileText,
  Quote,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useMci } from '../../context/MciContext';
import {
  IssueSeverity,
  SentimentLabel,
  UrgencyLevel,
} from '../../types/mci';
import {
  Banner,
  BasisText,
  Button,
  EmptyState,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
  SentimentText,
  StatusText,
  UrgencyText,
  formatShortDate,
} from '../../components/ui/Primitives';

interface EditableIssueDraft {
  proposalId: string;
  selected: boolean;
  title: string;
  description: string;
  category: string;
  priority: UrgencyLevel;
  severity: IssueSeverity;
  ownerId: string;
  targetResolutionDate: string;
  approvedIssueId?: string;
}

interface EditableCommitmentDraft {
  proposalId: string;
  selected: boolean;
  description: string;
  ownerName: string;
  ownerParty: 'Internal Team' | 'Customer';
  dueDate: string;
  priority: UrgencyLevel;
  evidence: string;
  approvedCommitmentId?: string;
}

function renderHighlightedTranscript(raw: string, highlightQuote: string | null) {
  if (!highlightQuote || highlightQuote.trim().length < 6) {
    return raw;
  }
  const needle = highlightQuote.trim();
  const idx = raw.toLowerCase().indexOf(needle.toLowerCase());
  if (idx === -1) return raw;
  const before = raw.slice(0, idx);
  const match = raw.slice(idx, idx + needle.length);
  const after = raw.slice(idx + needle.length);
  return (
    <>
      {before}
      <mark className="bg-amber-200/80 text-slate-950 px-1 py-0.5 rounded-sm font-medium">
        {match}
      </mark>
      {after}
    </>
  );
}

export function InteractionsPage() {
  const {
    workspace,
    selectedInteractionId,
    setSelectedInteractionId,
    navigateToAccount,
    navigateToIssue,
    openAnalyzeModal,
    updateInteractionAnalysis,
    approveInteractionActions,
    busy,
  } = useMci();

  const [search, setSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState('ALL');
  const [sentimentFilter, setSentimentFilter] = useState('ALL');
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);

  // Human edit mode state
  const [isEditingInsights, setIsEditingInsights] = useState(false);
  const [editSummary, setEditSummary] = useState('');
  const [editIntent, setEditIntent] = useState('');
  const [editSentiment, setEditSentiment] = useState<SentimentLabel>('Neutral');
  const [editScore, setEditScore] = useState<number>(0);
  const [editUrgency, setEditUrgency] = useState<UrgencyLevel>('Medium');

  // Action approval drafts
  const [issueDrafts, setIssueDrafts] = useState<EditableIssueDraft[]>([]);
  const [commitmentDrafts, setCommitmentDrafts] = useState<EditableCommitmentDraft[]>([]);

  const filteredInteractions = useMemo(() => {
    if (!workspace) return [];
    const q = search.trim().toLowerCase();
    return [...workspace.interactions]
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
      .filter((item) => {
        if (accountFilter !== 'ALL' && item.accountId !== accountFilter) return false;
        if (sentimentFilter !== 'ALL' && item.analysis.overallSentiment !== sentimentFilter)
          return false;
        if (q) {
          const acc = workspace.accounts.find((a) => a.id === item.accountId);
          const hay = `${item.title} ${acc?.name ?? ''} ${item.channel} ${item.analysis.executiveSummary} ${item.rawContent}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [workspace, search, accountFilter, sentimentFilter]);

  const activeInteraction = useMemo(() => {
    if (!workspace) return null;
    if (selectedInteractionId) {
      const found = workspace.interactions.find((i) => i.id === selectedInteractionId);
      if (found) return found;
    }
    return filteredInteractions[0] ?? workspace.interactions[0] ?? null;
  }, [workspace, selectedInteractionId, filteredInteractions]);

  useEffect(() => {
    if (!activeInteraction || !workspace) return;
    setHighlightedQuote(null);
    setIsEditingInsights(false);
    setEditSummary(activeInteraction.analysis.executiveSummary);
    setEditIntent(activeInteraction.analysis.customerIntent);
    setEditSentiment(activeInteraction.analysis.overallSentiment);
    setEditScore(activeInteraction.analysis.sentimentScore);
    setEditUrgency(activeInteraction.analysis.urgency);

    const defaultDue = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setIssueDrafts(
      activeInteraction.analysis.proposedIssues.map((p) => ({
        proposalId: p.proposalId,
        selected: !p.approvedIssueId,
        title: p.title,
        description: p.description,
        category: p.category,
        priority: p.priority,
        severity: p.severity,
        ownerId: activeInteraction.ownerId,
        targetResolutionDate: defaultDue,
        approvedIssueId: p.approvedIssueId,
      }))
    );
    setCommitmentDrafts(
      activeInteraction.analysis.proposedCommitments.map((p) => ({
        proposalId: p.proposalId,
        selected: !p.approvedCommitmentId,
        description: p.description,
        ownerName: p.ownerName,
        ownerParty: p.ownerParty,
        dueDate: p.dueDate,
        priority: p.priority,
        evidence: p.evidenceQuote,
        approvedCommitmentId: p.approvedCommitmentId,
      }))
    );
  }, [activeInteraction, workspace]);

  if (!workspace) return null;
  const term = workspace.config.terminology;

  const activeAccount = activeInteraction
    ? workspace.accounts.find((a) => a.id === activeInteraction.accountId) ?? null
    : null;
  const activeAccountHealth = activeAccount ? workspace.healthByAccount[activeAccount.id] : null;

  const handleSaveEdits = async () => {
    if (!activeInteraction) return;
    const ok = await updateInteractionAnalysis(activeInteraction.id, {
      executiveSummary: editSummary,
      customerIntent: editIntent,
      overallSentiment: editSentiment,
      sentimentScore: editScore,
      urgency: editUrgency,
      humanReviewed: true,
    });
    if (ok) setIsEditingInsights(false);
  };

  const handleApproveSelected = async () => {
    if (!activeInteraction) return;
    const issuesToCreate = issueDrafts
      .filter((d) => d.selected && !d.approvedIssueId && d.title.trim())
      .map((d) => ({
        proposalId: d.proposalId,
        title: d.title,
        description: d.description,
        category: d.category,
        priority: d.priority,
        severity: d.severity,
        ownerId: d.ownerId,
        targetResolutionDate: d.targetResolutionDate,
      }));
    const commitmentsToCreate = commitmentDrafts
      .filter((d) => d.selected && !d.approvedCommitmentId && d.description.trim())
      .map((d) => ({
        proposalId: d.proposalId,
        description: d.description,
        ownerName: d.ownerName,
        ownerParty: d.ownerParty,
        dueDate: d.dueDate,
        priority: d.priority,
        evidence: d.evidence,
      }));

    await approveInteractionActions(activeInteraction.id, {
      issuesToCreate,
      commitmentsToCreate,
    });
  };

  const pendingApprovalCount =
    issueDrafts.filter((d) => d.selected && !d.approvedIssueId).length +
    commitmentDrafts.filter((d) => d.selected && !d.approvedCommitmentId).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            {term.interactionSingular} Intelligence Workbench
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Ingest conversations, verify AI-extracted evidence quotes, edit insights, and approve
            tracked issues &amp; commitments.
          </p>
        </div>
        <Button variant="accent" size="sm" onClick={() => openAnalyzeModal(activeAccount?.id)}>
          <Sparkles className="w-3.5 h-3.5" />
          Analyze New {term.interactionSingular}
        </Button>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <Panel className="xl:col-span-4 overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search transcripts, topics..."
                className={`${INPUT_CLASS} pl-8 py-1.5 text-xs`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className={`${INPUT_CLASS} py-1.5 text-xs`}
              >
                <option value="ALL">All {term.accountPlural}</option>
                {workspace.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <select
                value={sentimentFilter}
                onChange={(e) => setSentimentFilter(e.target.value)}
                className={`${INPUT_CLASS} py-1.5 text-xs`}
              >
                <option value="ALL">All Sentiment</option>
                <option value="Positive">Positive</option>
                <option value="Neutral">Neutral</option>
                <option value="Mixed">Mixed</option>
                <option value="Negative">Negative</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[760px] overflow-y-auto">
            {filteredInteractions.map((item) => {
              const acc = workspace.accounts.find((a) => a.id === item.accountId);
              const isSelected = activeInteraction?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedInteractionId(item.id)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-medium text-slate-700 truncate">{acc?.name}</span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatShortDate(item.occurredAt)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 mt-0.5 line-clamp-1">
                    {item.title}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                    <SentimentText
                      sentiment={item.analysis.overallSentiment}
                      score={item.analysis.sentimentScore}
                    />
                    <span className="text-slate-500">{item.channel}</span>
                  </div>
                </button>
              );
            })}
            {filteredInteractions.length === 0 && (
              <EmptyState
                title="No matching interactions"
                description="Clear filters or analyze a new customer transcript."
              />
            )}
          </div>
        </Panel>

        {/* Right Detail Inspector */}
        <div className="xl:col-span-8 space-y-5">
          {!activeInteraction ? (
            <Panel>
              <EmptyState
                title="Select an interaction"
                description="Choose an interaction from the list or analyze a new customer transcript."
              />
            </Panel>
          ) : (
            <>
              {/* Interaction Header & Engine Provenance */}
              <Panel>
                <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      {activeAccount && (
                        <button
                          type="button"
                          onClick={() => navigateToAccount(activeAccount.id)}
                          className="font-semibold text-blue-700 hover:underline cursor-pointer"
                        >
                          {activeAccount.name}
                        </button>
                      )}
                      <span>·</span>
                      <span>{activeInteraction.channel}</span>
                      <span>·</span>
                      <span>{activeInteraction.category}</span>
                      <span>·</span>
                      <span className="font-mono">{formatShortDate(activeInteraction.occurredAt)}</span>
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {activeInteraction.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                      <SentimentText
                        sentiment={activeInteraction.analysis.overallSentiment}
                        score={activeInteraction.analysis.sentimentScore}
                      />
                      <span className="text-slate-400">|</span>
                      <span className="text-slate-500">
                        Urgency: <UrgencyText level={activeInteraction.analysis.urgency} />
                      </span>
                      <span className="text-slate-400">|</span>
                      <span className="text-slate-500">
                        Engine:{' '}
                        <span className="font-medium text-slate-800">
                          {activeInteraction.analysis.analysisEngine === 'gemini'
                            ? `Live Gemini (${activeInteraction.analysis.modelUsed})`
                            : `Rule-Based Fallback (${activeInteraction.analysis.modelUsed})`}
                        </span>
                      </span>
                      <span className="text-slate-400">|</span>
                      <StatusText
                        tone={activeInteraction.analysis.humanReviewed ? 'ok' : 'warn'}
                        label={
                          activeInteraction.analysis.humanReviewed
                            ? `Reviewed by ${activeInteraction.analysis.reviewedBy ?? 'User'}`
                            : 'Awaiting Human Review'
                        }
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsEditingInsights((v) => !v)}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {isEditingInsights ? 'Cancel Edit' : 'Edit Insights'}
                    </Button>
                  </div>
                </div>

                {activeInteraction.analysis.promptInjectionDetected && (
                  <div className="px-5 pt-4">
                    <Banner
                      tone="warn"
                      title="Untrusted Input Safeguard Triggered"
                      message="Instruction-like patterns were detected inside this customer interaction. Content was isolated as raw data so system policies remained unaffected."
                    />
                  </div>
                )}

                <div className="p-5 space-y-5">
                  {isEditingInsights ? (
                    <div className="space-y-4 bg-slate-50 border border-slate-200 rounded-md p-4">
                      <div>
                        <InputLabel htmlFor="edit-summary">Executive Summary</InputLabel>
                        <textarea
                          id="edit-summary"
                          rows={3}
                          value={editSummary}
                          onChange={(e) => setEditSummary(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <InputLabel htmlFor="edit-sentiment">Sentiment</InputLabel>
                          <select
                            id="edit-sentiment"
                            value={editSentiment}
                            onChange={(e) => setEditSentiment(e.target.value as SentimentLabel)}
                            className={INPUT_CLASS}
                          >
                            <option value="Positive">Positive</option>
                            <option value="Neutral">Neutral</option>
                            <option value="Mixed">Mixed</option>
                            <option value="Negative">Negative</option>
                          </select>
                        </div>
                        <div>
                          <InputLabel htmlFor="edit-score">Sentiment Score (-100..+100)</InputLabel>
                          <input
                            id="edit-score"
                            type="number"
                            min={-100}
                            max={100}
                            value={editScore}
                            onChange={(e) => setEditScore(Number(e.target.value))}
                            className={`${INPUT_CLASS} font-mono`}
                          />
                        </div>
                        <div>
                          <InputLabel htmlFor="edit-urgency">Urgency</InputLabel>
                          <select
                            id="edit-urgency"
                            value={editUrgency}
                            onChange={(e) => setEditUrgency(e.target.value as UrgencyLevel)}
                            className={INPUT_CLASS}
                          >
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                            <option value="Critical">Critical</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <InputLabel htmlFor="edit-intent">Customer Intent</InputLabel>
                        <input
                          id="edit-intent"
                          type="text"
                          value={editIntent}
                          onChange={(e) => setEditIntent(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" size="sm" onClick={() => setIsEditingInsights(false)}>
                          Cancel
                        </Button>
                        <Button variant="primary" size="sm" loading={busy} onClick={handleSaveEdits}>
                          Save Human Edits
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Executive Summary
                        </p>
                        <p className="text-sm text-slate-800 mt-1 leading-relaxed">
                          {activeInteraction.analysis.executiveSummary}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-slate-100">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Customer Intent
                          </p>
                          <p className="text-xs text-slate-800 mt-1 leading-relaxed">
                            {activeInteraction.analysis.customerIntent}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Key Topics &amp; Participants
                          </p>
                          <p className="text-xs text-slate-800 mt-1">
                            {activeInteraction.analysis.keyTopics.join(' · ')}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            Participants: {activeInteraction.participants.join(', ')}
                          </p>
                        </div>
                      </div>

                      {/* Sentiment Trajectory */}
                      <div className="pt-3 border-t border-slate-100">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                          Sentiment Trajectory
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {activeInteraction.analysis.sentimentTrajectory.map((step, idx) => (
                            <div key={idx} className="bg-slate-50/80 rounded-md p-3">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-800">{step.phase}</span>
                                <SentimentText sentiment={step.sentiment} score={step.score} />
                              </div>
                              <p className="text-[11px] text-slate-500 mt-1">{step.note}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </Panel>

              {/* Human Review & Action Approval Panel (Closes the AI -> Live Record -> Health Loop) */}
              <Panel>
                <SectionHeader
                  title="Human Review & Action Approval"
                  description={
                    activeAccountHealth
                      ? `Review AI-proposed ${term.issuePlural.toLowerCase()} and ${term.commitmentPlural.toLowerCase()}. Approving creates live tracked records and recalculates ${activeAccount?.name} health (currently ${activeAccountHealth.overallScore}/100).`
                      : 'Review and approve extracted records.'
                  }
                  action={
                    <Button
                      variant="accent"
                      size="sm"
                      loading={busy}
                      disabled={pendingApprovalCount === 0}
                      onClick={handleApproveSelected}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve Selected ({pendingApprovalCount})
                    </Button>
                  }
                />

                <div className="p-5 space-y-5">
                  {/* Proposed Issues */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-slate-900">
                      Extracted {term.issuePlural} ({issueDrafts.length})
                    </p>
                    {issueDrafts.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No new issues were extracted from this interaction.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                        {issueDrafts.map((draft, idx) => (
                          <div key={draft.proposalId} className="p-3.5 space-y-2.5">
                            <div className="flex items-start justify-between gap-3">
                              <label className="flex items-start gap-2.5 flex-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={draft.selected}
                                  disabled={Boolean(draft.approvedIssueId)}
                                  onChange={(e) => {
                                    const next = [...issueDrafts];
                                    next[idx] = { ...draft, selected: e.target.checked };
                                    setIssueDrafts(next);
                                  }}
                                  className="mt-1"
                                />
                                <div className="flex-1 space-y-2">
                                  <input
                                    type="text"
                                    value={draft.title}
                                    disabled={Boolean(draft.approvedIssueId)}
                                    onChange={(e) => {
                                      const next = [...issueDrafts];
                                      next[idx] = { ...draft, title: e.target.value };
                                      setIssueDrafts(next);
                                    }}
                                    className={`${INPUT_CLASS} py-1 text-xs font-medium`}
                                  />
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <select
                                      value={draft.severity}
                                      disabled={Boolean(draft.approvedIssueId)}
                                      onChange={(e) => {
                                        const next = [...issueDrafts];
                                        next[idx] = {
                                          ...draft,
                                          severity: e.target.value as IssueSeverity,
                                          priority: e.target.value as UrgencyLevel,
                                        };
                                        setIssueDrafts(next);
                                      }}
                                      className={`${INPUT_CLASS} py-1 text-xs`}
                                    >
                                      <option value="Low">Low Severity</option>
                                      <option value="Medium">Medium Severity</option>
                                      <option value="High">High Severity</option>
                                      <option value="Critical">Critical Severity</option>
                                    </select>
                                    <select
                                      value={draft.ownerId}
                                      disabled={Boolean(draft.approvedIssueId)}
                                      onChange={(e) => {
                                        const next = [...issueDrafts];
                                        next[idx] = { ...draft, ownerId: e.target.value };
                                        setIssueDrafts(next);
                                      }}
                                      className={`${INPUT_CLASS} py-1 text-xs`}
                                    >
                                      {workspace.users.map((u) => (
                                        <option key={u.id} value={u.id}>
                                          {u.name}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="date"
                                      value={draft.targetResolutionDate}
                                      disabled={Boolean(draft.approvedIssueId)}
                                      onChange={(e) => {
                                        const next = [...issueDrafts];
                                        next[idx] = {
                                          ...draft,
                                          targetResolutionDate: e.target.value,
                                        };
                                        setIssueDrafts(next);
                                      }}
                                      className={`${INPUT_CLASS} py-1 text-xs font-mono`}
                                    />
                                  </div>
                                </div>
                              </label>
                              {draft.approvedIssueId && (
                                <button
                                  type="button"
                                  onClick={() => navigateToIssue(draft.approvedIssueId!)}
                                  className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap cursor-pointer"
                                >
                                  Created {draft.approvedIssueId} →
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Proposed Commitments */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-900">
                      Extracted {term.commitmentPlural} ({commitmentDrafts.length})
                    </p>
                    {commitmentDrafts.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No new commitments were extracted from this interaction.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                        {commitmentDrafts.map((draft, idx) => (
                          <div key={draft.proposalId} className="p-3.5 space-y-2">
                            <div className="flex items-start justify-between gap-3">
                              <label className="flex items-start gap-2.5 flex-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={draft.selected}
                                  disabled={Boolean(draft.approvedCommitmentId)}
                                  onChange={(e) => {
                                    const next = [...commitmentDrafts];
                                    next[idx] = { ...draft, selected: e.target.checked };
                                    setCommitmentDrafts(next);
                                  }}
                                  className="mt-1"
                                />
                                <div className="flex-1 space-y-2">
                                  <input
                                    type="text"
                                    value={draft.description}
                                    disabled={Boolean(draft.approvedCommitmentId)}
                                    onChange={(e) => {
                                      const next = [...commitmentDrafts];
                                      next[idx] = { ...draft, description: e.target.value };
                                      setCommitmentDrafts(next);
                                    }}
                                    className={`${INPUT_CLASS} py-1 text-xs`}
                                  />
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <input
                                      type="text"
                                      value={draft.ownerName}
                                      disabled={Boolean(draft.approvedCommitmentId)}
                                      onChange={(e) => {
                                        const next = [...commitmentDrafts];
                                        next[idx] = { ...draft, ownerName: e.target.value };
                                        setCommitmentDrafts(next);
                                      }}
                                      className={`${INPUT_CLASS} py-1 text-xs`}
                                      placeholder="Owner"
                                    />
                                    <select
                                      value={draft.ownerParty}
                                      disabled={Boolean(draft.approvedCommitmentId)}
                                      onChange={(e) => {
                                        const next = [...commitmentDrafts];
                                        next[idx] = {
                                          ...draft,
                                          ownerParty: e.target.value as
                                            | 'Internal Team'
                                            | 'Customer',
                                        };
                                        setCommitmentDrafts(next);
                                      }}
                                      className={`${INPUT_CLASS} py-1 text-xs`}
                                    >
                                      <option value="Internal Team">Internal Team</option>
                                      <option value="Customer">Customer</option>
                                    </select>
                                    <input
                                      type="date"
                                      value={draft.dueDate}
                                      disabled={Boolean(draft.approvedCommitmentId)}
                                      onChange={(e) => {
                                        const next = [...commitmentDrafts];
                                        next[idx] = { ...draft, dueDate: e.target.value };
                                        setCommitmentDrafts(next);
                                      }}
                                      className={`${INPUT_CLASS} py-1 text-xs font-mono`}
                                    />
                                  </div>
                                </div>
                              </label>
                              {draft.approvedCommitmentId && (
                                <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                                  Added {draft.approvedCommitmentId}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Panel>

              {/* Structured Intelligence Signals Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Panel>
                  <SectionHeader title="Pain Points & Explicit Requirements" />
                  <div className="p-5 space-y-4 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 mb-2">Pain Points</p>
                      {activeInteraction.analysis.painPoints.length > 0 ? (
                        <ul className="space-y-2.5">
                          {activeInteraction.analysis.painPoints.map((p, idx) => (
                            <li key={idx} className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-800">{p.text}</span>
                                <BasisText basis={p.basis} />
                              </div>
                              {p.evidenceQuote && (
                                <button
                                  type="button"
                                  onClick={() => setHighlightedQuote(p.evidenceQuote)}
                                  className="text-[11px] text-blue-700 hover:underline text-left flex items-center gap-1 cursor-pointer"
                                >
                                  <Quote className="w-3 h-3 shrink-0" />
                                  Highlight quote in transcript
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-500">None detected.</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      <p className="font-semibold text-slate-900 mb-2">Explicit Requirements</p>
                      {activeInteraction.analysis.explicitRequirements.length > 0 ? (
                        <ul className="space-y-2.5">
                          {activeInteraction.analysis.explicitRequirements.map((r, idx) => (
                            <li key={idx} className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-800">{r.text}</span>
                                <BasisText basis={r.basis} />
                              </div>
                              {r.evidenceQuote && (
                                <button
                                  type="button"
                                  onClick={() => setHighlightedQuote(r.evidenceQuote)}
                                  className="text-[11px] text-blue-700 hover:underline text-left flex items-center gap-1 cursor-pointer"
                                >
                                  <Quote className="w-3 h-3 shrink-0" />
                                  Highlight quote in transcript
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-500">None detected.</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      <p className="font-semibold text-slate-900 mb-1.5">Unresolved Questions</p>
                      {activeInteraction.analysis.unresolvedQuestions.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-1 text-slate-700">
                          {activeInteraction.analysis.unresolvedQuestions.map((q, idx) => (
                            <li key={idx}>{q}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-500">No open questions logged.</p>
                      )}
                    </div>
                  </div>
                </Panel>

                <Panel>
                  <SectionHeader title="Risk, Escalation & Expansion Signals" />
                  <div className="p-5 space-y-4 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900 mb-1.5">
                        Escalation &amp; Dissatisfaction Indicators
                      </p>
                      {activeInteraction.analysis.escalationSignals.length === 0 &&
                      activeInteraction.analysis.dissatisfactionIndicators.length === 0 ? (
                        <p className="text-slate-500">No escalation or dissatisfaction flags.</p>
                      ) : (
                        <ul className="space-y-2">
                          {[
                            ...activeInteraction.analysis.escalationSignals,
                            ...activeInteraction.analysis.dissatisfactionIndicators,
                          ].map((s, idx) => (
                            <li key={idx} className="text-red-900 bg-red-50/60 rounded p-2.5">
                              <p className="font-medium">{s.text}</p>
                              {s.evidenceQuote && (
                                <button
                                  type="button"
                                  onClick={() => setHighlightedQuote(s.evidenceQuote)}
                                  className="text-[11px] text-red-700 hover:underline mt-1 cursor-pointer"
                                >
                                  “{s.evidenceQuote.slice(0, 120)}”
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      <p className="font-semibold text-slate-900 mb-1.5">
                        Observed Retention Risk Signals
                      </p>
                      {activeInteraction.analysis.retentionRiskSignals.length > 0 ? (
                        <ul className="space-y-2">
                          {activeInteraction.analysis.retentionRiskSignals.map((r, idx) => (
                            <li key={idx} className="space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-amber-900">{r.text}</span>
                                <BasisText basis={r.basis} />
                              </div>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-500">No retention risk signals observed.</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      <p className="font-semibold text-slate-900 mb-1.5">
                        Expansion Opportunities
                      </p>
                      {activeInteraction.analysis.expansionOpportunities.length > 0 ? (
                        <ul className="space-y-2">
                          {activeInteraction.analysis.expansionOpportunities.map((x, idx) => (
                            <li key={idx} className="space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-emerald-900">{x.text}</span>
                                <BasisText basis={x.basis} />
                              </div>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-500">No expansion signals mentioned.</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                      <p className="font-semibold text-slate-900 mb-1.5">
                        Recommended Next Actions
                      </p>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700">
                        {activeInteraction.analysis.recommendedNextActions.map((act, idx) => (
                          <li key={idx}>{act}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Panel>
              </div>

              {/* Original Source Transcript Viewer with Evidence Highlighting */}
              <Panel>
                <SectionHeader
                  title="Original Conversation & Evidence Verification"
                  description={
                    highlightedQuote
                      ? 'Highlighting selected evidence quote inside raw source transcript.'
                      : 'Click any evidence quote above or below to highlight the exact source passage.'
                  }
                  action={
                    highlightedQuote ? (
                      <Button variant="ghost" size="sm" onClick={() => setHighlightedQuote(null)}>
                        Clear Highlight
                      </Button>
                    ) : (
                      <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5" />
                        {activeInteraction.sourceFileName || activeInteraction.channel}
                      </span>
                    )
                  }
                />
                <div className="p-5 space-y-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4 font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed max-h-[300px] overflow-y-auto">
                    {renderHighlightedTranscript(activeInteraction.rawContent, highlightedQuote)}
                  </div>

                  {activeInteraction.analysis.evidenceItems.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Supporting Evidence Index ({activeInteraction.analysis.evidenceItems.length})
                      </p>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                        {activeInteraction.analysis.evidenceItems.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => setHighlightedQuote(ev.quote)}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-slate-900">{ev.claim}</span>
                              <BasisText basis={ev.basis} />
                            </div>
                            <p className="text-[11px] text-slate-500 font-mono mt-1 line-clamp-2">
                              “{ev.quote}”
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      AI findings clearly distinguish explicitly stated facts, AI-inferred signals,
                      and items requiring human verification before operational action.
                    </span>
                  </div>
                </div>
              </Panel>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
