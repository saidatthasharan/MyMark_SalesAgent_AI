import React, { useEffect, useMemo, useState } from 'react';
import { Database, Search, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Conversation,
  ConversationMessage,
  LeadDisposition,
  QualificationStatus,
} from '../types/domain';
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
  statusToneForQualification,
} from '../components/ui/Primitives';

export function LeadsPage({
  initialConversationId,
  onClearInitial,
}: {
  initialConversationId?: string | null;
  onClearInitial?: () => void;
}) {
  const {
    conversations,
    loadMessages,
    updateConversation,
    removeConversation,
    loadStarterDataset,
    loadingData,
  } = useWorkspace();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dispositionFilter, setDispositionFilter] = useState<string>('all');

  const [selectedId, setSelectedId] = useState<string | null>(initialConversationId || null);
  const [transcript, setTranscript] = useState<ConversationMessage[]>([]);
  const [loadingTranscript, setLoadingTranscript] = useState(false);

  const [editDisposition, setEditDisposition] = useState<LeadDisposition>('open');
  const [editFollowUp, setEditFollowUp] = useState<boolean>(false);
  const [editNote, setEditNote] = useState<string>('');
  const [savingDetail, setSavingDetail] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (initialConversationId) {
      setSelectedId(initialConversationId);
      onClearInitial?.();
    }
  }, [initialConversationId, onClearInitial]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  useEffect(() => {
    if (!selectedConversation) {
      setTranscript([]);
      return;
    }
    setEditDisposition(selectedConversation.disposition);
    setEditFollowUp(selectedConversation.followUpRequired);
    setEditNote(selectedConversation.followUpNote || '');

    let cancelled = false;
    setLoadingTranscript(true);
    void loadMessages(selectedConversation.id)
      .then((msgs) => {
        if (!cancelled) setTranscript(msgs);
      })
      .finally(() => {
        if (!cancelled) setLoadingTranscript(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadMessages, selectedConversation]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return conversations.filter((c) => {
      if (statusFilter !== 'all' && c.qualificationStatus !== statusFilter) return false;
      if (dispositionFilter !== 'all' && c.disposition !== dispositionFilter) return false;
      if (!q) return true;
      return (
        c.leadName.toLowerCase().includes(q) ||
        c.leadCompany.toLowerCase().includes(q) ||
        c.leadContact.toLowerCase().includes(q) ||
        c.intentDetected.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q)
      );
    });
  }, [conversations, dispositionFilter, searchTerm, statusFilter]);

  const handleSaveDetail = async () => {
    if (!selectedConversation) return;
    if (selectedConversation.qualificationStatus === 'opted_out') {
      setFeedback({
        tone: 'error',
        msg: 'Opted-out leads are locked by compliance rules and cannot be reopened.',
      });
      return;
    }
    setSavingDetail(true);
    setFeedback(null);
    try {
      const updated: Conversation = {
        ...selectedConversation,
        disposition: editDisposition,
        followUpRequired: editFollowUp,
        followUpNote: editNote.trim().slice(0, 500),
      };
      await updateConversation(updated);
      setFeedback({ tone: 'success', msg: 'Lead disposition and follow-up saved.' });
    } catch (err) {
      setFeedback({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Unable to update lead record.',
      });
    } finally {
      setSavingDetail(false);
    }
  };

  const handleDelete = async (convId: string) => {
    setFeedback(null);
    try {
      await removeConversation(convId);
      if (selectedId === convId) setSelectedId(null);
      setFeedback({ tone: 'success', msg: 'Lead conversation deleted.' });
    } catch (err) {
      setFeedback({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Unable to delete record.',
      });
    }
  };

  const statusCounts = useMemo(() => {
    const map: Record<string, number> = { all: conversations.length };
    for (const c of conversations) {
      map[c.qualificationStatus] = (map[c.qualificationStatus] || 0) + 1;
    }
    return map;
  }, [conversations]);

  return (
    <div className="space-y-5">
      {feedback && (
        <Banner
          tone={feedback.tone}
          message={feedback.msg}
          action={
            <Button variant="ghost" size="sm" onClick={() => setFeedback(null)}>
              Dismiss
            </Button>
          }
        />
      )}

      {/* Search & Filter Toolbar */}
      <Panel className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search leads by name, intent, email, or summary..."
              aria-label="Search leads"
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto max-w-full">
              {(['all', 'qualified', 'qualifying', 'handed_off', 'opted_out'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'all' ? 'All' : formatLabel(st)}{' '}
                    <span className="font-mono tabular-nums text-slate-400">
                      {statusCounts[st] || 0}
                    </span>
                  </button>
                )
              )}
            </div>

            <select
              aria-label="Filter by disposition"
              value={dispositionFilter}
              onChange={(e) => setDispositionFilter(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none"
            >
              <option value="all">All Dispositions</option>
              <option value="open">Open</option>
              <option value="follow_up_scheduled">Follow-Up Scheduled</option>
              <option value="human_review">Human Review</option>
              <option value="closed_qualified">Closed Qualified</option>
              <option value="closed_opted_out">Closed Opted Out</option>
              <option value="closed_unqualified">Closed Unqualified</option>
            </select>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Leads List (Desktop Table + Mobile Cards) */}
        <Panel className={selectedConversation ? 'xl:col-span-7' : 'xl:col-span-12'}>
          <SectionHeader
            title="Leads & Conversation Records"
            description={`${filtered.length} matching records out of ${conversations.length} total.`}
          />

          {filtered.length === 0 ? (
            <EmptyState
              title={
                conversations.length === 0
                  ? 'No lead records stored yet'
                  : 'No leads match your current filter'
              }
              description={
                conversations.length === 0
                  ? 'Run a live conversation in Live Agent or load the starter personal-loan demonstration dataset.'
                  : 'Clear your search query or select All statuses to view existing leads.'
              }
              action={
                conversations.length === 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={loadingData}
                    onClick={() => void loadStarterDataset()}
                  >
                    <Database className="w-3.5 h-3.5" />
                    Load Starter Demo Dataset
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearchTerm('');
                      setStatusFilter('all');
                      setDispositionFilter('all');
                    }}
                  >
                    Reset Filters
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Desktop Data Table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 px-4">Lead</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Disposition</th>
                      <th className="py-2.5 px-4">Follow-Up</th>
                      <th className="py-2.5 px-4 text-right">Msgs</th>
                      <th className="py-2.5 px-4 text-right">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-xs">
                    {filtered.map((conv) => {
                      const active = conv.id === selectedId;
                      return (
                        <tr
                          key={conv.id}
                          onClick={() => setSelectedId(conv.id)}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-blue-50/50' : 'hover:bg-slate-50/90'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">
                              {conv.leadName}
                              {conv.isDemoMode && (
                                <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                                  · Demo
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                              {conv.intentDetected || conv.leadCompany || 'Sales inquiry'}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <StatusText
                              tone={statusToneForQualification(conv.qualificationStatus)}
                              label={formatLabel(conv.qualificationStatus)}
                            />
                          </td>
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {formatLabel(conv.disposition)}
                          </td>
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            {conv.followUpRequired ? 'Required' : 'None'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {conv.messageCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                            {formatShortDate(conv.updatedAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards (< md, zero horizontal overflow on 360px/390px) */}
              <div className="md:hidden divide-y divide-slate-200/80">
                {filtered.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className={`w-full text-left p-4 space-y-1.5 cursor-pointer ${
                      conv.id === selectedId ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {conv.leadName}
                      </span>
                      <StatusText
                        tone={statusToneForQualification(conv.qualificationStatus)}
                        label={formatLabel(conv.qualificationStatus)}
                      />
                    </div>
                    <p className="text-xs text-slate-600 truncate">
                      {conv.intentDetected || 'Sales inquiry'}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                      <span>{formatLabel(conv.disposition)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{conv.followUpRequired ? 'Follow-up required' : 'No follow-up'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{conv.messageCount} msgs</span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </Panel>

        {/* Conversation Detail & Transcript Inspector */}
        {selectedConversation && (
          <Panel className="xl:col-span-5">
            <SectionHeader
              title={selectedConversation.leadName}
              description={`${selectedConversation.leadCompany || 'Individual'} · ${selectedConversation.leadContact || 'No contact captured'}`}
              action={
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void handleDelete(selectedConversation.id)}
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedId(null)}
                    aria-label="Close detail panel"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              }
            />

            <div className="p-5 space-y-5">
              {/* Summary & Extracted Fields */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Qualification Status</span>
                  <StatusText
                    tone={statusToneForQualification(
                      selectedConversation.qualificationStatus as QualificationStatus
                    )}
                    label={formatLabel(selectedConversation.qualificationStatus)}
                  />
                </div>
                {selectedConversation.objections.length > 0 && (
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-slate-500 shrink-0">Objections</span>
                    <span className="text-slate-800 text-right">
                      {selectedConversation.objections.join(' · ')}
                    </span>
                  </div>
                )}
                {Object.keys(selectedConversation.extractedFields || {}).length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <p className="font-medium text-slate-700">Extracted Lead Details</p>
                    {Object.entries(selectedConversation.extractedFields).map(([k, v]) =>
                      v ? (
                        <div key={k} className="flex items-center justify-between gap-3">
                          <span className="text-slate-500">{formatLabel(k)}</span>
                          <span className="font-mono text-slate-900 text-right">{v}</span>
                        </div>
                      ) : null
                    )}
                  </div>
                )}
                {selectedConversation.summary && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="font-medium text-slate-700 mb-1">Summary</p>
                    <p className="text-slate-600 leading-relaxed">{selectedConversation.summary}</p>
                  </div>
                )}
              </div>

              {/* Disposition & Follow-Up Controls */}
              <div className="pt-4 border-t border-slate-200/80 space-y-3">
                <div>
                  <InputLabel htmlFor="detail-disposition">Lead Disposition</InputLabel>
                  <select
                    id="detail-disposition"
                    disabled={selectedConversation.qualificationStatus === 'opted_out'}
                    value={editDisposition}
                    onChange={(e) => setEditDisposition(e.target.value as LeadDisposition)}
                    className={INPUT_CLASS}
                  >
                    <option value="open">Open</option>
                    <option value="follow_up_scheduled">Follow-Up Scheduled</option>
                    <option value="human_review">Human Review</option>
                    <option value="closed_qualified">Closed Qualified</option>
                    <option value="closed_opted_out">Closed Opted Out</option>
                    <option value="closed_unqualified">Closed Unqualified</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={selectedConversation.qualificationStatus === 'opted_out'}
                    checked={editFollowUp}
                    onChange={(e) => setEditFollowUp(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Follow-up required by human specialist
                </label>

                <div>
                  <InputLabel htmlFor="detail-followup-note">Follow-Up Note</InputLabel>
                  <textarea
                    id="detail-followup-note"
                    rows={2}
                    maxLength={500}
                    disabled={selectedConversation.qualificationStatus === 'opted_out'}
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Add specialist follow-up instructions..."
                    className={INPUT_CLASS}
                  />
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  loading={savingDetail}
                  disabled={selectedConversation.qualificationStatus === 'opted_out'}
                  onClick={() => void handleSaveDetail()}
                >
                  Update Lead Record
                </Button>
              </div>

              {/* Transcript History */}
              <div className="pt-4 border-t border-slate-200/80 space-y-2.5">
                <p className="text-xs font-semibold text-slate-900">
                  Conversation Transcript ({transcript.length})
                </p>
                {loadingTranscript ? (
                  <p className="text-xs text-slate-500">Loading transcript...</p>
                ) : transcript.length === 0 ? (
                  <p className="text-xs text-slate-500">No messages recorded for this session.</p>
                ) : (
                  <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                    {transcript.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 rounded-md border text-xs leading-relaxed ${
                          m.role === 'prospect'
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-800 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] opacity-70 mb-1">
                          <span className="font-medium">{formatLabel(m.role)}</span>
                          <span className="font-mono tabular-nums">
                            {formatShortDate(m.createdAt)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap break-words">{m.content}</p>
                        {m.guardrailTriggered && (
                          <p className="mt-1.5 text-[11px] text-amber-700 font-medium">
                            Guardrail: {m.guardrailNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
