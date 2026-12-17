import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, MessageSquarePlus, RotateCcw, Search } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { InteractionChannel, SentimentLabel, UrgencyLevel } from '../../types/ci';
import {
  Banner,
  Button,
  EmptyState,
  HelpTooltip,
  INPUT_CLASS,
  InputLabel,
  PaginationBar,
  Panel,
  SectionHeader,
  StatusText,
  formatShortDate,
} from '../../components/ui/Primitives';
import {
  BusinessConversationStatus,
  CONTEXTUAL_HELP,
  getBusinessConversationStatus,
  getChannelLabel,
  getCustomerMatchMeta,
  getLanguageDisplayName,
  getPrimaryConcernSummary,
  getPriorityMeta,
  getSentimentMeta,
} from '../../lib/businessLabels';

type DateRangeFilter = 'all' | '24h' | '7d' | '30d';
type SortOption = 'newest' | 'oldest' | 'priority' | 'customer';

const PAGE_SIZE = 10;

export function CiInboxPage() {
  const {
    workspace,
    busyAction,
    inboxPresetFilter,
    clearInboxPresetFilter,
    openConversation,
    ingestInteraction,
    analyseInteraction,
    loadMultiIndustryDemo,
  } = useCi();

  // Filter & sort state
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [channelFilter, setChannelFilter] = useState<InteractionChannel | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<BusinessConversationStatus | 'all'>('all');
  const [sentimentFilter, setSentimentFilter] = useState<SentimentLabel | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<UrgencyLevel | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [page, setPage] = useState(1);

  // Add conversation form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [externalId, setExternalId] = useState('');
  const [sourceProvider, setSourceProvider] = useState('Customer Support Team');
  const [channel, setChannel] = useState<InteractionChannel>('human_voice_call');
  const [claimedName, setClaimedName] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [orderOrRef, setOrderOrRef] = useState('');
  const [transcript, setTranscript] = useState('');
  const [autoAnalyse, setAutoAnalyse] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Apply drill-down filter when arriving from Overview KPI cards
  useEffect(() => {
    if (!inboxPresetFilter) return;
    setStatusFilter(inboxPresetFilter.status ?? 'all');
    setSentimentFilter(inboxPresetFilter.sentiment ?? 'all');
    setPriorityFilter(inboxPresetFilter.priority ?? 'all');
    setSearch(inboxPresetFilter.search ?? '');
    setDateRange('all');
    setChannelFilter('all');
    setPage(1);
    clearInboxPresetFilter();
  }, [inboxPresetFilter, clearInboxPresetFilter]);

  const hasActiveFilters =
    search.trim() !== '' ||
    dateRange !== 'all' ||
    channelFilter !== 'all' ||
    statusFilter !== 'all' ||
    sentimentFilter !== 'all' ||
    priorityFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setDateRange('all');
    setChannelFilter('all');
    setStatusFilter('all');
    setSentimentFilter('all');
    setPriorityFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  const filteredConversations = useMemo(() => {
    if (!workspace) return [];
    const now = Date.now();
    const rangeCutoffMs =
      dateRange === '24h'
        ? now - 24 * 60 * 60 * 1000
        : dateRange === '7d'
          ? now - 7 * 24 * 60 * 60 * 1000
          : dateRange === '30d'
            ? now - 30 * 24 * 60 * 60 * 1000
            : 0;

    const query = search.trim().toLowerCase();

    const filtered = workspace.interactions.filter((item) => {
      const analysis = workspace.analyses[item.interactionId];
      const status = getBusinessConversationStatus(item);

      if (rangeCutoffMs > 0) {
        const ts = new Date(item.ingestedAt).getTime();
        if (Number.isFinite(ts) && ts < rangeCutoffMs) return false;
      }
      if (channelFilter !== 'all' && item.channel !== channelFilter) return false;
      if (statusFilter !== 'all' && status.key !== statusFilter) return false;
      if (sentimentFilter !== 'all' && analysis?.sentiment.label !== sentimentFilter) return false;
      if (priorityFilter !== 'all' && analysis?.urgency !== priorityFilter) return false;

      if (query) {
        const haystack = [
          item.externalInteractionId,
          item.sourceProvider,
          item.identityClaims.claimedName ?? '',
          item.identityClaims.customerId ?? '',
          item.identityClaims.orderId ?? '',
          item.correlation.crmRecord?.fullName ?? '',
          getPrimaryConcernSummary(item, analysis),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.ingestedAt).getTime() - new Date(b.ingestedAt).getTime();
      }
      if (sortBy === 'priority') {
        const rankA = workspace.analyses[a.interactionId]
          ? getPriorityMeta(workspace.analyses[a.interactionId].urgency).rank
          : 0;
        const rankB = workspace.analyses[b.interactionId]
          ? getPriorityMeta(workspace.analyses[b.interactionId].urgency).rank
          : 0;
        if (rankB !== rankA) return rankB - rankA;
        return new Date(b.ingestedAt).getTime() - new Date(a.ingestedAt).getTime();
      }
      if (sortBy === 'customer') {
        const nameA = (
          a.correlation.crmRecord?.fullName ||
          a.identityClaims.claimedName ||
          a.externalInteractionId
        ).toLowerCase();
        const nameB = (
          b.correlation.crmRecord?.fullName ||
          b.identityClaims.claimedName ||
          b.externalInteractionId
        ).toLowerCase();
        return nameA.localeCompare(nameB);
      }
      return new Date(b.ingestedAt).getTime() - new Date(a.ingestedAt).getTime();
    });
  }, [workspace, search, dateRange, channelFilter, statusFilter, sentimentFilter, priorityFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredConversations.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedConversations = useMemo(
    () => filteredConversations.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredConversations, safePage]
  );

  const handleSubmitConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTranscript = transcript.trim();
    if (trimmedTranscript.length < 20) {
      setFormError('Please paste the full conversation transcript (at least 20 characters).');
      return;
    }

    const generatedId =
      externalId.trim() || `CONV-${new Date().toISOString().slice(0, 10)}-${Math.floor(1000 + Math.random() * 9000)}`;

    await ingestInteraction({
      externalInteractionId: generatedId,
      sourceProvider: sourceProvider.trim() || 'Manual entry',
      channel,
      claimedName: claimedName.trim() || undefined,
      customerId: customerId.trim() || undefined,
      orderId: orderOrRef.trim() || undefined,
      rawTranscript: trimmedTranscript,
      autoAnalyse,
    });

    setExternalId('');
    setClaimedName('');
    setCustomerId('');
    setOrderOrRef('');
    setTranscript('');
    setShowAddForm(false);
  };

  if (!workspace) return null;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Customer Conversations</h1>
          <p className="text-sm text-slate-600 mt-1">
            Review conversations received from calls, meetings, emails and customer support
            channels.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant={showAddForm ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => {
              setFormError(null);
              setShowAddForm((v) => !v);
            }}
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            {showAddForm ? 'Close form' : 'Add a customer conversation'}
          </Button>
        </div>
      </div>

      {/* Collapsible Add Conversation Form */}
      {showAddForm && (
        <Panel>
          <SectionHeader
            title="Add a customer conversation"
            description="Paste a completed call, meeting, email or chat transcript. Personal details such as phone numbers and IDs are masked automatically."
          />
          <form onSubmit={(e) => void handleSubmitConversation(e)} className="p-5 space-y-4">
            {formError && <Banner tone="error" title="Please check the form" message={formError} />}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <InputLabel htmlFor="conv-customer-name">Customer name</InputLabel>
                <input
                  id="conv-customer-name"
                  type="text"
                  value={claimedName}
                  onChange={(e) => setClaimedName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="conv-customer-id" hint="Optional">
                  Customer or account ID
                </InputLabel>
                <input
                  id="conv-customer-id"
                  type="text"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  placeholder="e.g. CUST-SAAS-101"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="conv-channel">Conversation type</InputLabel>
                <select
                  id="conv-channel"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as InteractionChannel)}
                  className={INPUT_CLASS}
                >
                  <option value="human_voice_call">Phone call</option>
                  <option value="meeting_transcript">Meeting</option>
                  <option value="customer_email">Email</option>
                  <option value="chat_conversation">Chat</option>
                  <option value="contact_centre">Contact centre call</option>
                  <option value="ai_voice_call">AI voice call</option>
                  <option value="manual_entry">Manual note</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <InputLabel htmlFor="conv-source">Source team or channel</InputLabel>
                <input
                  id="conv-source"
                  type="text"
                  value={sourceProvider}
                  onChange={(e) => setSourceProvider(e.target.value)}
                  placeholder="e.g. Support Desk, Zoom, Account Team"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="conv-ref" hint="Optional">
                  Conversation reference ID
                </InputLabel>
                <input
                  id="conv-ref"
                  type="text"
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  placeholder="Auto-generated if left blank"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="conv-order" hint="Optional">
                  Order or case reference
                </InputLabel>
                <input
                  id="conv-order"
                  type="text"
                  value={orderOrRef}
                  onChange={(e) => setOrderOrRef(e.target.value)}
                  placeholder="e.g. ORD-9921"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <InputLabel htmlFor="conv-transcript" hint="Supports English, Hindi, Telugu, Tamil, Kannada & Malayalam">
                Conversation transcript
              </InputLabel>
              <textarea
                id="conv-transcript"
                rows={5}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={'Customer: Hi, we were promised our billing issue would be resolved yesterday, and our team is still blocked.\nAgent: I apologise for the delay. Let me escalate this to our billing specialists right away.'}
                className={INPUT_CLASS}
                required
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAnalyse}
                  onChange={(e) => setAutoAnalyse(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
                Analyse automatically as soon as it is added
              </label>

              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setShowAddForm(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" loading={busyAction === 'ingest'}>
                  Save &amp; analyse conversation
                </Button>
              </div>
            </div>
          </form>
        </Panel>
      )}

      {/* Filter & Search Bar */}
      <Panel className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search customer, reference, or topic..."
              aria-label="Search conversations"
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by date"
              value={dateRange}
              onChange={(e) => {
                setDateRange(e.target.value as DateRangeFilter);
                setPage(1);
              }}
              className={INPUT_CLASS}
            >
              <option value="all">All dates</option>
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by conversation type"
              value={channelFilter}
              onChange={(e) => {
                setChannelFilter(e.target.value as InteractionChannel | 'all');
                setPage(1);
              }}
              className={INPUT_CLASS}
            >
              <option value="all">All types</option>
              <option value="human_voice_call">Phone call</option>
              <option value="ai_voice_call">AI voice call</option>
              <option value="contact_centre">Contact centre call</option>
              <option value="meeting_transcript">Meeting</option>
              <option value="customer_email">Email</option>
              <option value="chat_conversation">Chat</option>
              <option value="manual_entry">Manual note</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as BusinessConversationStatus | 'all');
                setPage(1);
              }}
              className={INPUT_CLASS}
            >
              <option value="all">All statuses</option>
              <option value="review_required">Review required</option>
              <option value="ready_for_review">Ready for review</option>
              <option value="received">Received</option>
              <option value="being_analysed">Being analysed</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by sentiment"
              value={sentimentFilter}
              onChange={(e) => {
                setSentimentFilter(e.target.value as SentimentLabel | 'all');
                setPage(1);
              }}
              className={INPUT_CLASS}
            >
              <option value="all">All feedback</option>
              <option value="negative">Negative</option>
              <option value="mixed">Mixed</option>
              <option value="neutral">Neutral</option>
              <option value="positive">Positive</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600">
            <label htmlFor="priority-filter" className="text-slate-500">
              Priority:
            </label>
            <select
              id="priority-filter"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value as UrgencyLevel | 'all');
                setPage(1);
              }}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-blue-700 focus:outline-none"
            >
              <option value="all">All priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <span className="text-slate-300">·</span>

            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              Sort:
            </span>
            <select
              aria-label="Sort conversations"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-blue-700 focus:outline-none"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="priority">Highest priority</option>
              <option value="customer">Customer name (A–Z)</option>
            </select>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500 tabular-nums">
              {filteredConversations.length} conversation
              {filteredConversations.length === 1 ? '' : 's'}
            </span>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <RotateCcw className="w-3.5 h-3.5" />
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </Panel>

      {/* Conversations Table */}
      <Panel>
        {paginatedConversations.length === 0 ? (
          workspace.interactions.length === 0 ? (
            <EmptyState
              title="No customer conversations yet"
              description="Add a completed call, meeting, email or chat transcript—or load a sample conversation to explore how insights work."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button variant="primary" size="sm" onClick={() => setShowAddForm(true)}>
                    Add a customer conversation
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busyAction === 'demo_enterprise_saas'}
                    onClick={() => void loadMultiIndustryDemo('enterprise_saas')}
                  >
                    Try sample conversation
                  </Button>
                </div>
              }
            />
          ) : (
            <EmptyState
              title="No conversations match these filters"
              description="Try clearing one or more filters to view all conversations."
              action={
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Clear all filters
                </Button>
              }
            />
          )
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">Customer &amp; Reference</th>
                    <th className="py-3 px-4">Date &amp; Source</th>
                    <th className="py-3 px-4">Main Concern / Summary</th>
                    <th className="py-3 px-4">
                      <span className="inline-flex items-center gap-1">
                        Customer Sentiment
                        <HelpTooltip label="Customer sentiment" explanation={CONTEXTUAL_HELP.sentiment} />
                      </span>
                    </th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-xs">
                  {paginatedConversations.map((item) => {
                    const analysis = workspace.analyses[item.interactionId];
                    const status = getBusinessConversationStatus(item);
                    const sentiment = analysis ? getSentimentMeta(analysis.sentiment.label) : null;
                    const priority = analysis ? getPriorityMeta(analysis.urgency) : null;
                    const match = getCustomerMatchMeta(item.correlation.status);
                    const customerName =
                      item.correlation.crmRecord?.fullName ||
                      item.identityClaims.claimedName ||
                      'Unidentified customer';

                    return (
                      <tr
                        key={item.interactionId}
                        tabIndex={0}
                        onClick={() => openConversation(item.interactionId)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openConversation(item.interactionId);
                          }
                        }}
                        className="hover:bg-slate-50/90 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-700"
                      >
                        <td className="py-3.5 px-4 align-top min-w-[180px]">
                          <p className="font-semibold text-slate-900">{customerName}</p>
                          <p className="font-mono text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {item.externalInteractionId}
                          </p>
                          {item.correlation.status !== 'matched_verified_id' && (
                            <p className="text-[11px] text-amber-700 mt-0.5">{match.label}</p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <p className="font-mono text-[11px] text-slate-700 tabular-nums">
                            {formatShortDate(item.ingestedAt)}
                          </p>
                          <p className="text-slate-500 mt-0.5">{getChannelLabel(item.channel)}</p>
                          {item.languageSummary.primaryLanguage !== 'en' && (
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {getLanguageDisplayName(item.languageSummary.primaryLanguage)}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top max-w-md">
                          <p className="text-slate-800 line-clamp-2 leading-relaxed">
                            {getPrimaryConcernSummary(item, analysis)}
                          </p>
                          {analysis && (
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Suggested team: {analysis.routingDecision.departmentName}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          {sentiment && priority ? (
                            <div className="space-y-0.5">
                              <div>
                                <StatusText tone={sentiment.tone} label={sentiment.label} />
                              </div>
                              <div>
                                <StatusText tone={priority.tone} label={`${priority.label} priority`} />
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">Not analysed yet</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <StatusText tone={status.tone} label={status.label} />
                        </td>

                        <td
                          className="py-3.5 px-4 align-top text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {!analysis ? (
                            <Button
                              variant="primary"
                              size="sm"
                              loading={busyAction === `analyse_${item.interactionId}`}
                              onClick={() => void analyseInteraction(item.interactionId)}
                            >
                              Analyse now
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openConversation(item.interactionId)}
                            >
                              Open insights
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <PaginationBar
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredConversations.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </Panel>
    </div>
  );
}
