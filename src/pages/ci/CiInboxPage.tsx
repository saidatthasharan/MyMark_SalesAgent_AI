import React, { useMemo, useState } from 'react';
import { Plus, Search, Sparkles } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { InteractionChannel, InteractionSourceType } from '../../types/ci';
import {
  Button,
  EmptyState,
  formatLabel,
  formatShortDate,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

export function CiInboxPage() {
  const {
    workspace,
    busyAction,
    ingestInteraction,
    analyseInteraction,
    loadMultiIndustryDemo,
    setSelectedInteractionId,
    setActiveModule,
  } = useCi();

  const interactions = workspace?.interactions || [];
  const analyses = workspace?.analyses || {};

  // Search & multi-criteria filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [correlationFilter, setCorrelationFilter] = useState<string>('all');
  const [reviewFilter, setReviewFilter] = useState<string>('all');

  // Ingestion Form
  const [showIngest, setShowIngest] = useState(false);
  const [externalId, setExternalId] = useState(`INT-${Date.now().toString().slice(-5)}`);
  const [sourceProvider, setSourceProvider] = useState('CloudMeet AI Recorder (Post-Call)');
  const [channel, setChannel] = useState<InteractionChannel>('meeting_transcript');
  const [sourceType, setSourceType] = useState<InteractionSourceType>('meeting_recorder');
  const [claimedName, setClaimedName] = useState('Priya Nair');
  const [customerId, setCustomerId] = useState('CUST-SAAS-7710');
  const [applicationId, setApplicationId] = useState('SUB-SAAS-2026-7710');
  const [rawTranscript, setRawTranscript] = useState(
    'Customer: Our production SSO login on SUB-SAAS-2026-7710 has been failing for 11 hours. Please escalate to engineering and update us by today EOD.\nAgent: Acknowledged Priya, I am escalating SUB-SAAS-2026-7710 to Tier-2 Support Engineering and will follow up within 2 hours.'
  );

  const filteredInteractions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return interactions.filter((inter) => {
      if (channelFilter !== 'all' && inter.channel !== channelFilter) return false;
      if (statusFilter !== 'all' && inter.processingStatus !== statusFilter) return false;
      if (correlationFilter !== 'all' && inter.correlation.status !== correlationFilter) return false;
      if (reviewFilter !== 'all' && inter.reviewStatus !== reviewFilter) return false;
      if (!q) return true;
      const hay = [
        inter.externalInteractionId,
        inter.sourceProvider,
        inter.businessDomain,
        inter.identityClaims.claimedName || '',
        inter.identityClaims.customerId || '',
        inter.correlation.crmRecord?.fullName || '',
        inter.segments.map((s) => s.redactedText).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [interactions, searchQuery, channelFilter, statusFilter, correlationFilter, reviewFilter]);

  const handleIngestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await ingestInteraction({
      externalInteractionId: externalId,
      sourceProvider,
      sourceType,
      channel,
      businessDomain: workspace?.tenantConfig.industryDomain,
      claimedName: claimedName || undefined,
      customerId: customerId || undefined,
      applicationId: applicationId || undefined,
      rawTranscript,
      autoAnalyse: true,
    });
    setShowIngest(false);
    setExternalId(`INT-${Date.now().toString().slice(-5)}`);
  };

  return (
    <div className="space-y-5">
      <Panel>
        <SectionHeader
          title="Completed Interaction Inbox"
          description="Ingested voice calls, meeting transcripts, emails, chat logs, and verified webhooks with PII redaction, duplicate prevention, and verified-ID correlation."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                loading={busyAction === 'demo_ambiguous_category'}
                onClick={() => void loadMultiIndustryDemo('ambiguous_category')}
              >
                Load Unknown-Category Sample
              </Button>
              <Button variant="primary" size="sm" onClick={() => setShowIngest((v) => !v)}>
                <Plus className="w-3.5 h-3.5" />
                {showIngest ? 'Close Form' : 'Ingest Interaction'}
              </Button>
            </div>
          }
        />

        {/* Manual / Multi-Channel Ingestion Form */}
        {showIngest && (
          <form
            onSubmit={(e) => void handleIngestSubmit(e)}
            className="p-5 border-b border-slate-200/80 bg-slate-50/70 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <InputLabel htmlFor="ing-ext-id">External Interaction ID</InputLabel>
                <input
                  id="ing-ext-id"
                  required
                  value={externalId}
                  onChange={(e) => setExternalId(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="ing-provider">Source Provider</InputLabel>
                <input
                  id="ing-provider"
                  required
                  value={sourceProvider}
                  onChange={(e) => setSourceProvider(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="ing-channel">Interaction Channel</InputLabel>
                <select
                  id="ing-channel"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as InteractionChannel)}
                  className={INPUT_CLASS}
                >
                  <option value="ai_voice_call">AI Voice Call</option>
                  <option value="human_voice_call">Human Voice Call</option>
                  <option value="contact_centre">Contact Centre</option>
                  <option value="meeting_transcript">Meeting Transcript</option>
                  <option value="customer_email">Customer Email</option>
                  <option value="chat_conversation">Chat Conversation</option>
                  <option value="manual_entry">Manual Entry</option>
                </select>
              </div>
              <div>
                <InputLabel htmlFor="ing-source-type">Originating Source Type</InputLabel>
                <select
                  id="ing-source-type"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as InteractionSourceType)}
                  className={INPUT_CLASS}
                >
                  <option value="meeting_recorder">Meeting Recorder</option>
                  <option value="third_party_ai_calling_agent">Third-Party AI Voice Agent</option>
                  <option value="human_telecaller">Human Representative</option>
                  <option value="contact_centre_executive">Contact Centre Executive</option>
                  <option value="email_gateway">Email Gateway</option>
                  <option value="chat_platform">Chat Platform</option>
                  <option value="external_webhook">External Webhook</option>
                  <option value="manual_transcript_upload">Manual Upload</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <InputLabel htmlFor="ing-name" hint="Optional">
                  Claimed Customer Name
                </InputLabel>
                <input
                  id="ing-name"
                  value={claimedName}
                  onChange={(e) => setClaimedName(e.target.value)}
                  placeholder="e.g. Priya Nair or Ramesh Kumar (ambiguous)"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="ing-cust-id" hint="Verified ID">
                  External Customer ID
                </InputLabel>
                <input
                  id="ing-cust-id"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  placeholder="CUST-SAAS-7710 / CUST-HLTH-6201 / CUST-MFG-4105"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="ing-op-id" hint="Subscription / Case / Shipment">
                  Operational Record ID
                </InputLabel>
                <input
                  id="ing-op-id"
                  value={applicationId}
                  onChange={(e) => setApplicationId(e.target.value)}
                  placeholder="SUB-SAAS-2026-7710 / CASE-HLTH-2026-6201"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <InputLabel htmlFor="ing-transcript">
                Completed Transcript (Speaker-Prefixed Lines)
              </InputLabel>
              <textarea
                id="ing-transcript"
                required
                rows={4}
                value={rawTranscript}
                onChange={(e) => setRawTranscript(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowIngest(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={busyAction === 'ingest'}>
                Ingest &amp; Analyse
              </Button>
            </div>
          </form>
        )}

        {/* Search & Filter Toolbar */}
        <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-1">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, customer, text..."
              aria-label="Search interactions"
              className={`${INPUT_CLASS} pl-8 py-1.5 text-xs`}
            />
          </div>
          <select
            aria-label="Filter by channel"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className={`${INPUT_CLASS} py-1.5 text-xs`}
          >
            <option value="all">All Channels</option>
            <option value="ai_voice_call">AI Voice Call</option>
            <option value="human_voice_call">Human Voice Call</option>
            <option value="contact_centre">Contact Centre</option>
            <option value="meeting_transcript">Meeting Transcript</option>
            <option value="customer_email">Customer Email</option>
            <option value="chat_conversation">Chat Conversation</option>
            <option value="manual_entry">Manual Entry</option>
          </select>
          <select
            aria-label="Filter by processing status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${INPUT_CLASS} py-1.5 text-xs`}
          >
            <option value="all">All Processing States</option>
            <option value="analysed">Analysed</option>
            <option value="needs_review">Needs Review</option>
            <option value="ingested">Ingested</option>
          </select>
          <select
            aria-label="Filter by correlation status"
            value={correlationFilter}
            onChange={(e) => setCorrelationFilter(e.target.value)}
            className={`${INPUT_CLASS} py-1.5 text-xs`}
          >
            <option value="all">All Correlation States</option>
            <option value="matched_verified_id">Matched Verified ID</option>
            <option value="ambiguous_multiple_matches">Ambiguous Matches</option>
            <option value="unmatched_external_id">Unmatched ID</option>
          </select>
          <select
            aria-label="Filter by human review status"
            value={reviewFilter}
            onChange={(e) => setReviewFilter(e.target.value)}
            className={`${INPUT_CLASS} py-1.5 text-xs`}
          >
            <option value="all">All Review States</option>
            <option value="pending_review">Pending Review</option>
            <option value="reviewed">Reviewed</option>
            <option value="escalated">Escalated</option>
          </select>
        </div>

        {/* High-Density Data Table */}
        {filteredInteractions.length === 0 ? (
          <EmptyState
            title="No matching interactions"
            description="Adjust filters or ingest a completed interaction to populate the inbox."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-medium bg-slate-50/50">
                  <th className="py-2.5 px-4">Interaction &amp; Channel</th>
                  <th className="py-2.5 px-4">Customer Correlation</th>
                  <th className="py-2.5 px-4">Category &amp; Sentiment</th>
                  <th className="py-2.5 px-4">Safety &amp; Dedup</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInteractions.map((inter) => {
                  const anl = analyses[inter.interactionId];
                  return (
                    <tr key={inter.interactionId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 align-top">
                        <p className="font-mono font-semibold text-slate-900">
                          {inter.externalInteractionId}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {formatLabel(inter.channel)} · {inter.sourceProvider}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 tabular-nums mt-0.5">
                          {formatShortDate(inter.ingestedAt)} · {inter.segments.length} segs
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <StatusText
                          tone={
                            inter.correlation.status === 'matched_verified_id'
                              ? 'ok'
                              : inter.correlation.status === 'ambiguous_multiple_matches'
                                ? 'error'
                                : 'warn'
                          }
                          label={formatLabel(inter.correlation.status)}
                        />
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {inter.correlation.crmRecord?.fullName ||
                            inter.identityClaims.claimedName ||
                            'Unlinked'}
                        </p>
                        {inter.correlation.matchedCustomerId && (
                          <p className="text-[11px] font-mono text-slate-400">
                            {inter.correlation.matchedCustomerId}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top">
                        {anl ? (
                          <>
                            <p className="font-medium text-slate-900">
                              {formatLabel(anl.issueCategory)}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {formatLabel(anl.sentiment.label)} · {anl.urgency.toUpperCase()} ·{' '}
                              {anl.multilingual.primaryLanguage.toUpperCase()}
                            </p>
                          </>
                        ) : (
                          <span className="text-slate-400">Not analysed</span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top font-mono text-[11px] text-slate-600 tabular-nums">
                        <p>{inter.totalPiiRedactions} PII redacted</p>
                        {inter.promptInjectionDetected && (
                          <p className="text-red-700 font-semibold">Injection isolated</p>
                        )}
                        {inter.duplicateAttemptsBlocked > 0 && (
                          <p className="text-amber-700">
                            {inter.duplicateAttemptsBlocked} duplicate(s) blocked
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top space-y-1">
                        <div>
                          <StatusText
                            tone={
                              inter.processingStatus === 'analysed'
                                ? 'ok'
                                : inter.processingStatus === 'needs_review'
                                  ? 'warn'
                                  : 'neutral'
                            }
                            label={formatLabel(inter.processingStatus)}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Review: {formatLabel(inter.reviewStatus)}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={busyAction === `analyse_${inter.interactionId}`}
                            onClick={() => void analyseInteraction(inter.interactionId)}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {anl ? 'Re-Analyse' : 'Analyse'}
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              setSelectedInteractionId(inter.interactionId);
                              setActiveModule('intelligence');
                            }}
                          >
                            Inspect
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
