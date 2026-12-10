import React, { useState } from 'react';
import { Inbox, Play, Plus } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { CiModuleId } from '../../types/ci';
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

const PRESETS = {
  telugu_support: {
    externalRef: `CALL-TEL-${new Date().getFullYear()}-4419`,
    sourceProvider: 'External AI Voice Caller (Sandbox)',
    sourceChannel: 'ai_voice_call',
    businessDomain: 'Financial Services — Personal Loans',
    customerRef: 'CUST-HYD-8842',
    customerName: 'Suresh Reddy',
    customerId: 'CUST-HYD-8842',
    applicationId: 'APP-PL-2026-4419',
    phone: '+91-9848011223',
    transcript:
      '[00:00] AI Caller: Namaskaram Suresh garu, calling about personal loan offers. Are you looking for a new loan?\n[00:07] Customer: Kotha loan kadu andi! Nenu already personal loan documents submit chesanu 4 days back, APP-PL-2026-4419. Inka verification status update raledu, chala delay avutundi.\n[00:22] Customer: 48 hours lo update istamu annaru, urgent ga Application Support team check chesi callback ivvandi.',
  },
  ambiguous_hinglish: {
    externalRef: `CALL-HIN-AMBIG-${Date.now().toString().slice(-4)}`,
    sourceProvider: 'Contact Centre Telecaller (Sandbox)',
    sourceChannel: 'contact_centre',
    businessDomain: 'Customer Support',
    customerRef: 'UNVERIFIED-NAME-ONLY',
    customerName: 'Ramesh Kumar',
    customerId: '',
    applicationId: '',
    phone: '',
    transcript:
      '[00:00] Representative: Namaste, kaise madad kar sakta hoon?\n[00:05] Customer: Mera naam Ramesh Kumar hai. Mujhe mere account ka status pata karna hai, abhi tak update nahi aaya.',
  },
  billing_dispute: {
    externalRef: `CALL-BILL-${Date.now().toString().slice(-4)}`,
    sourceProvider: 'Human Support Desk (Sandbox)',
    sourceChannel: 'human_voice_call',
    businessDomain: 'Enterprise Billing & Operations',
    customerRef: 'CUST-MUM-5510',
    customerName: 'Ananya Deshmukh',
    customerId: 'CUST-MUM-5510',
    applicationId: 'ORD-2026-9910',
    phone: '+91-9820112255',
    transcript:
      '[00:00] Customer: Hi, I noticed a duplicate charge on my annual invoice ORD-2026-9910. Please check billing reconciliation and reverse the duplicate charge.',
  },
};

export function CiInboxPage({
  onNavigate,
}: {
  onNavigate: (module: CiModuleId, interactionId?: string) => void;
}) {
  const { workspace, busyAction, ingestInteraction, runTeluguDemo } = useCi();
  const [showIngestForm, setShowIngestForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [externalRef, setExternalRef] = useState(PRESETS.telugu_support.externalRef);
  const [sourceProvider, setSourceProvider] = useState(PRESETS.telugu_support.sourceProvider);
  const [sourceChannel, setSourceChannel] = useState(PRESETS.telugu_support.sourceChannel);
  const [businessDomain, setBusinessDomain] = useState(PRESETS.telugu_support.businessDomain);
  const [customerName, setCustomerName] = useState(PRESETS.telugu_support.customerName);
  const [customerId, setCustomerId] = useState(PRESETS.telugu_support.customerId);
  const [applicationId, setApplicationId] = useState(PRESETS.telugu_support.applicationId);
  const [phone, setPhone] = useState(PRESETS.telugu_support.phone);
  const [consentProvided, setConsentProvided] = useState(true);
  const [transcript, setTranscript] = useState(PRESETS.telugu_support.transcript);

  const loadPreset = (key: keyof typeof PRESETS) => {
    const p = PRESETS[key];
    setExternalRef(p.externalRef);
    setSourceProvider(p.sourceProvider);
    setSourceChannel(p.sourceChannel);
    setBusinessDomain(p.businessDomain);
    setCustomerName(p.customerName);
    setCustomerId(p.customerId);
    setApplicationId(p.applicationId);
    setPhone(p.phone);
    setTranscript(p.transcript);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = await ingestInteraction({
      externalRef,
      sourceProvider,
      sourceChannel,
      businessDomain,
      customerRef: customerId || customerName || 'UNVERIFIED',
      customerName,
      verifiedIdentifiers: {
        ...(customerId ? { customerId } : {}),
        ...(applicationId ? { applicationId } : {}),
        ...(phone ? { phone } : {}),
      },
      consentMetadata: {
        recordingNoticeProvided: consentProvided,
        consentStatus: consentProvided ? 'captured' : 'not_supplied',
      },
      rawTranscriptText: transcript,
      autoAnalyze: true,
    });
    if (id) {
      setShowIngestForm(false);
      onNavigate('intelligence', id);
    }
  };

  const interactions = (workspace?.interactions || []).filter((b) =>
    statusFilter === 'all' ? true : b.interaction.processingStatus === statusFilter
  );

  return (
    <div className="space-y-5">
      <Panel>
        <SectionHeader
          title="Completed Interaction Inbox"
          description="Ingest completed transcripts from external AI voice callers, telecallers, or contact-centre webhooks. Duplicate externalRef deliveries are prevented automatically."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                loading={busyAction === 'demo_telugu'}
                onClick={async () => {
                  const id = await runTeluguDemo(false);
                  if (id) onNavigate('intelligence', id);
                }}
              >
                <Play className="w-3.5 h-3.5" />
                Run Telugu Demo
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowIngestForm((v) => !v)}
              >
                <Plus className="w-3.5 h-3.5" />
                {showIngestForm ? 'Close Ingestion Form' : 'Ingest Completed Interaction'}
              </Button>
            </div>
          }
        />

        {showIngestForm && (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="p-5 border-b border-slate-200/80 bg-slate-50/60 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900">
                Load Sandbox Test Preset (Post-Interaction Transcript)
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => loadPreset('telugu_support')}>
                  Telugu-English Loan Support
                </Button>
                <Button size="sm" variant="secondary" onClick={() => loadPreset('ambiguous_hinglish')}>
                  Hinglish Ambiguous Name-Only
                </Button>
                <Button size="sm" variant="secondary" onClick={() => loadPreset('billing_dispute')}>
                  Billing Duplicate Charge
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <InputLabel htmlFor="ci-ext-ref" hint="Idempotency key input">
                  External Call / Record Ref
                </InputLabel>
                <input
                  id="ci-ext-ref"
                  required
                  value={externalRef}
                  onChange={(e) => setExternalRef(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="ci-provider">Source Provider</InputLabel>
                <input
                  id="ci-provider"
                  required
                  value={sourceProvider}
                  onChange={(e) => setSourceProvider(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="ci-domain">Business Domain</InputLabel>
                <input
                  id="ci-domain"
                  value={businessDomain}
                  onChange={(e) => setBusinessDomain(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <InputLabel htmlFor="ci-name" hint="Never auto-linked alone">
                  Customer Name
                </InputLabel>
                <input
                  id="ci-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="ci-cust-id">Verified Customer ID</InputLabel>
                <input
                  id="ci-cust-id"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  placeholder="e.g. CUST-HYD-8842"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="ci-app-id">Verified Application / Order ID</InputLabel>
                <input
                  id="ci-app-id"
                  value={applicationId}
                  onChange={(e) => setApplicationId(e.target.value)}
                  placeholder="e.g. APP-PL-2026-4419"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="ci-phone">Verified Phone</InputLabel>
                <input
                  id="ci-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91-9848011223"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <InputLabel
                htmlFor="ci-transcript"
                hint="Speaker-labelled lines ([mm:ss] Customer: ...)"
              >
                Completed Interaction Transcript (Original text preserved verbatim)
              </InputLabel>
              <textarea
                id="ci-transcript"
                required
                rows={5}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                className={`${INPUT_CLASS} font-mono text-xs`}
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentProvided}
                  onChange={(e) => setConsentProvided(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Originating channel confirmed recording notice / consent metadata
              </label>

              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowIngestForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={busyAction === 'ingest'}>
                  Ingest &amp; Run Post-Interaction Intelligence
                </Button>
              </div>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="px-5 py-3 border-b border-slate-200/80 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Filter status:</span>
          {['all', 'action_pending', 'awaiting_review', 'action_completed', 'analysed'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {st === 'all' ? 'All' : formatLabel(st)}
            </button>
          ))}
        </div>

        {interactions.length === 0 ? (
          <EmptyState
            title="No matching completed interactions"
            description="Ingest a completed transcript above or trigger the Telugu-English personal-loan application-support scenario."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {interactions.map((bundle) => {
              const { interaction, decision, correlation, actions } = bundle;
              return (
                <div
                  key={interaction.interactionId}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Inbox className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold text-slate-900">
                        {interaction.customerName || interaction.customerRef}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-[11px] text-slate-600">
                        {interaction.externalRef}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">{interaction.sourceProvider}</span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {bundle.analysis?.executiveSummary || bundle.segments[0]?.redactedText}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span>
                        Language:{' '}
                        <strong className="text-slate-800">
                          {interaction.languageSummary.primaryLanguage.toUpperCase()}
                        </strong>{' '}
                        ({interaction.languageSummary.codeMixedStyles.join(', ')})
                      </span>
                      <span>
                        Routed:{' '}
                        <strong className="text-slate-800">
                          {decision?.departmentName || 'Pending'}
                        </strong>
                      </span>
                      <span>
                        Match:{' '}
                        <StatusText
                          tone={
                            correlation?.matchStatus === 'matched_verified'
                              ? 'ok'
                              : correlation?.matchStatus === 'ambiguous_needs_review'
                                ? 'warn'
                                : 'neutral'
                          }
                          label={formatLabel(correlation?.matchStatus || 'pending')}
                        />
                      </span>
                      <span>
                        Actions: <strong className="text-slate-800">{actions.length}</strong>
                      </span>
                      <span>{formatShortDate(interaction.ingestedAt)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusText
                      tone={
                        interaction.processingStatus === 'action_completed'
                          ? 'ok'
                          : interaction.processingStatus === 'awaiting_review'
                            ? 'warn'
                            : 'accent'
                      }
                      label={formatLabel(interaction.processingStatus)}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onNavigate('intelligence', interaction.interactionId)}
                    >
                      Inspect
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
