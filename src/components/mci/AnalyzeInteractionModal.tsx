import React, { useEffect, useState } from 'react';
import { FileUp, Sparkles } from 'lucide-react';
import { useMci } from '../../context/MciContext';
import { InteractionChannel } from '../../types/mci';
import { Button, INPUT_CLASS, InputLabel, Modal } from '../ui/Primitives';

const CHANNELS: InteractionChannel[] = [
  'Meeting Transcript',
  'Call Transcript',
  'Support Conversation',
  'Email',
  'Chat Conversation',
  'Manual Note',
];

const QUICK_SAMPLE_TRANSCRIPTS: {
  label: string;
  channel: InteractionChannel;
  category: string;
  title: string;
  content: string;
}[] = [
  {
    label: 'Escalation Call (SLA & Integration)',
    channel: 'Meeting Transcript',
    category: 'Escalation Review',
    title: 'Urgent Production Sync & SLA Escalation Review',
    content: `Customer VP of Operations: Thanks for joining on short notice. Over the past 72 hours, our nightly webhook reconciliation has timed out twice, delaying downstream billing statements across three regional hubs. This is unacceptable ahead of our month-end close.
Customer Technical Lead: We specifically need a deterministic retry queue with idempotency keys and a real-time alert feed before Friday at 17:00 UTC. Also, can you clarify whether the v3 batch endpoint supports 50,000 records per call?
Account Director: Understood. We are treating this as a top-priority incident. Our engineering lead will deliver the hotfix patch and root-cause post-mortem by Thursday afternoon, and I will share a daily status briefing every morning at 09:00 until stability is confirmed for 7 consecutive days.
Customer VP of Operations: Appreciate the ownership. If we stabilize this before the Q4 steering committee, we still intend to bring two additional regional operating units onto the platform next quarter.`,
  },
  {
    label: 'Expansion & EBR Check-In',
    channel: 'Call Transcript',
    category: 'Executive Business Review',
    title: 'Quarterly Executive Business Review & Phase 2 Scope',
    content: `Executive Sponsor: Adoption across our core operations team reached 91% this month, and ticket triage time dropped noticeably after the last workflow update.
Operations Manager: One remaining pain point is exporting multi-region commitment status into our executive board pack without manual formatting. We need a scheduled CSV or PDF summary digest.
Customer Success Manager: We will configure the automated weekly executive digest by next Wednesday and send over a Phase 2 onboarding timeline for your European division by Friday.
Executive Sponsor: Great — if the security questionnaire is cleared by Legal, we want to expand to 4 additional facilities in Q1.`,
  },
];

export function AnalyzeInteractionModal() {
  const {
    workspace,
    isAnalyzeModalOpen,
    analyzeModalAccountId,
    closeAnalyzeModal,
    analyzeInteraction,
    busy,
  } = useMci();

  const [accountId, setAccountId] = useState('');
  const [title, setTitle] = useState('');
  const [channel, setChannel] = useState<InteractionChannel>('Meeting Transcript');
  const [category, setCategory] = useState('');
  const [participantsText, setParticipantsText] = useState('');
  const [rawContent, setRawContent] = useState('');
  const [sourceFileName, setSourceFileName] = useState<string | undefined>(undefined);
  const [forceFallback, setForceFallback] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspace || !isAnalyzeModalOpen) return;
    setAccountId(analyzeModalAccountId || workspace.accounts[0]?.id || '');
    setCategory(workspace.config.interactionCategories[0] || 'Executive Business Review');
    setFormError(null);
  }, [workspace, isAnalyzeModalOpen, analyzeModalAccountId]);

  if (!workspace) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200_000) {
      setFormError('File exceeds 200 KB limit. Please upload a concise transcript or text file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (text.trim().length < 20) {
        setFormError('Uploaded file appears empty or too short to analyze.');
        return;
      }
      setRawContent(text.slice(0, 38000));
      setSourceFileName(file.name);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
      }
      setFormError(null);
    };
    reader.readAsText(file);
  };

  const applySample = (sample: (typeof QUICK_SAMPLE_TRANSCRIPTS)[number]) => {
    setTitle(sample.title);
    setChannel(sample.channel);
    setCategory(
      workspace.config.interactionCategories.includes(sample.category)
        ? sample.category
        : workspace.config.interactionCategories[0] || sample.category
    );
    setRawContent(sample.content);
    setSourceFileName(undefined);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountId) {
      setFormError(`Please select a ${workspace.config.terminology.accountSingular.toLowerCase()}.`);
      return;
    }
    if (title.trim().length < 3) {
      setFormError('Please enter an interaction title (at least 3 characters).');
      return;
    }
    if (rawContent.trim().length < 20) {
      setFormError('Please paste or upload at least 20 characters of conversation content.');
      return;
    }
    setFormError(null);
    const id = await analyzeInteraction({
      accountId,
      title: title.trim(),
      channel,
      category,
      participants: participantsText
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
      sourceFileName,
      rawContent: rawContent.trim(),
      forceFallback,
    });
    if (id) {
      setTitle('');
      setRawContent('');
      setParticipantsText('');
      setSourceFileName(undefined);
    }
  };

  return (
    <Modal
      open={isAnalyzeModalOpen}
      onClose={closeAnalyzeModal}
      title={`Analyze Customer ${workspace.config.terminology.interactionSingular}`}
      description="Ingest a transcript, call log, email thread, chat, or meeting note. MyMark extracts structured intelligence, evidence quotes, and human-reviewable actions."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
              Load example:
            </span>
            {QUICK_SAMPLE_TRANSCRIPTS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => applySample(s)}
                className="text-xs font-medium text-blue-700 hover:text-blue-900 underline underline-offset-2 cursor-pointer"
              >
                {s.label}
              </button>
            ))}
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer border border-slate-300 rounded-md px-2.5 py-1.5 bg-white hover:bg-slate-50">
            <FileUp className="w-3.5 h-3.5" />
            <span>Upload .txt / .md / .csv</span>
            <input
              type="file"
              accept=".txt,.md,.csv,.json,.log"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
        </div>

        {formError && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <InputLabel htmlFor="analyze-account">
              {workspace.config.terminology.accountSingular}
            </InputLabel>
            <select
              id="analyze-account"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className={INPUT_CLASS}
            >
              {workspace.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({acc.industry})
                </option>
              ))}
            </select>
          </div>
          <div>
            <InputLabel htmlFor="analyze-title">Interaction Title</InputLabel>
            <input
              id="analyze-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Q4 Renewal & Platform Reliability Review"
              className={INPUT_CLASS}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <InputLabel htmlFor="analyze-channel">Channel</InputLabel>
            <select
              id="analyze-channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as InteractionChannel)}
              className={INPUT_CLASS}
            >
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <InputLabel htmlFor="analyze-category">Category</InputLabel>
            <select
              id="analyze-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={INPUT_CLASS}
            >
              {workspace.config.interactionCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <InputLabel htmlFor="analyze-participants" hint="Comma-separated">
              Participants
            </InputLabel>
            <input
              id="analyze-participants"
              type="text"
              value={participantsText}
              onChange={(e) => setParticipantsText(e.target.value)}
              placeholder="Optional — defaults to account contacts"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <InputLabel
            htmlFor="analyze-content"
            hint={sourceFileName ? `File: ${sourceFileName}` : `${rawContent.length} chars`}
          >
            Transcript, Email, Chat, or Meeting Notes
          </InputLabel>
          <textarea
            id="analyze-content"
            rows={8}
            value={rawContent}
            onChange={(e) => setRawContent(e.target.value)}
            placeholder="Paste raw customer interaction text here. Customer statements are isolated as untrusted data before analysis..."
            className={`${INPUT_CLASS} font-mono text-xs leading-relaxed`}
            required
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="text-xs text-slate-600 space-y-1">
            <div>
              Engine:{' '}
              <span className="font-medium text-slate-900">
                {workspace.geminiConfigured && !forceFallback
                  ? 'Live Server-Side Gemini Intelligence (gemini-4-hydrogen)'
                  : 'Transparent Rule-Based Fallback Analyzer'}
              </span>
            </div>
            {workspace.geminiConfigured && (
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceFallback}
                  onChange={(e) => setForceFallback(e.target.checked)}
                />
                Use deterministic rule-based fallback for instant offline comparison
              </label>
            )}
          </div>

          <div className="flex items-center gap-2 justify-end">
            <Button variant="secondary" onClick={closeAnalyzeModal} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" loading={busy}>
              <Sparkles className="w-3.5 h-3.5" />
              Run Intelligence Analysis
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
