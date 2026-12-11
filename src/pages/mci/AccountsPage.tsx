import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Building2, Edit3, Plus, Search, Sparkles } from 'lucide-react';
import { useMci } from '../../context/MciContext';
import { AccountRecord, IndustryName, RelationshipStatus } from '../../types/mci';
import {
  Button,
  EmptyState,
  HealthScoreInline,
  INPUT_CLASS,
  InputLabel,
  Modal,
  Panel,
  SectionHeader,
  SentimentText,
  StatusText,
  UrgencyText,
  formatDateOnly,
  formatShortDate,
  statusToneForQualification,
} from '../../components/ui/Primitives';

const INDUSTRIES: IndustryName[] = [
  'Healthcare & HealthTech',
  'Enterprise SaaS',
  'Manufacturing & Industrial Tech',
  'Banking & Financial Services',
  'Retail & E-Commerce',
  'Logistics & Supply Chain',
  'Telecommunications',
  'Professional Services',
];

const RELATIONSHIP_STATUSES: RelationshipStatus[] = [
  'Onboarding',
  'Active',
  'Expansion',
  'At Risk',
  'Executive Review',
  'Renewal',
];

export function AccountsPage() {
  const {
    workspace,
    selectedAccountId,
    setSelectedAccountId,
    navigateToInteraction,
    navigateToIssue,
    openAnalyzeModal,
    createAccount,
    updateAccount,
    setActiveModule,
    busy,
  } = useMci();

  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('ALL');
  const [healthFilter, setHealthFilter] = useState('ALL');
  const [ownerFilter, setOwnerFilter] = useState('ALL');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingAccount, setEditingAccount] = useState<AccountRecord | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState<IndustryName>('Enterprise SaaS');
  const [segment, setSegment] = useState('Enterprise');
  const [ownerId, setOwnerId] = useState('');
  const [relationshipStatus, setRelationshipStatus] = useState<RelationshipStatus>('Active');
  const [region, setRegion] = useState('North America');
  const [summary, setSummary] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactTitle, setContactTitle] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  const openCreateModal = () => {
    if (!workspace) return;
    setEditingAccount(null);
    setName('');
    setIndustry(workspace.config.primaryIndustry);
    setSegment(workspace.config.customerSegments[0] || 'Enterprise');
    setOwnerId(workspace.users[0]?.id || '');
    setRelationshipStatus('Active');
    setRegion('North America');
    setSummary('');
    setContactName('');
    setContactTitle('');
    setContactEmail('');
    setModalMode('create');
  };

  const openEditModal = (acc: AccountRecord) => {
    setEditingAccount(acc);
    setName(acc.name);
    setIndustry(acc.industry);
    setSegment(acc.segment);
    setOwnerId(acc.ownerId);
    setRelationshipStatus(acc.relationshipStatus);
    setRegion(acc.region);
    setSummary(acc.summary);
    setModalMode('edit');
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modalMode === 'create') {
      const id = await createAccount({
        name,
        industry,
        segment,
        ownerId,
        relationshipStatus,
        region,
        summary,
        primaryContact: contactName.trim()
          ? { name: contactName, title: contactTitle, email: contactEmail }
          : undefined,
      });
      if (id) {
        setModalMode(null);
        setSelectedAccountId(id);
      }
    } else if (modalMode === 'edit' && editingAccount) {
      const ok = await updateAccount(editingAccount.id, {
        name,
        industry,
        segment,
        ownerId,
        relationshipStatus,
        region,
        summary,
      });
      if (ok) setModalMode(null);
    }
  };

  const filteredAccounts = useMemo(() => {
    if (!workspace) return [];
    const q = search.trim().toLowerCase();
    return workspace.accounts.filter((a) => {
      if (industryFilter !== 'ALL' && a.industry !== industryFilter) return false;
      if (ownerFilter !== 'ALL' && a.ownerId !== ownerFilter) return false;
      const health = workspace.healthByAccount[a.id];
      if (healthFilter !== 'ALL' && health?.category !== healthFilter) return false;
      if (
        q &&
        !a.name.toLowerCase().includes(q) &&
        !a.industry.toLowerCase().includes(q) &&
        !a.ownerName.toLowerCase().includes(q) &&
        !a.region.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workspace, search, industryFilter, healthFilter, ownerFilter]);

  if (!workspace) return null;
  const term = workspace.config.terminology;

  const selectedAccount = selectedAccountId
    ? workspace.accounts.find((a) => a.id === selectedAccountId) ?? null
    : null;

  // =========================================================================
  // ACCOUNT 360 DETAIL VIEW
  // =========================================================================
  if (selectedAccount) {
    const health = workspace.healthByAccount[selectedAccount.id];
    const contacts = workspace.contacts.filter((c) => c.accountId === selectedAccount.id);
    const interactions = workspace.interactions
      .filter((i) => i.accountId === selectedAccount.id)
      .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());
    const issues = workspace.issues.filter((i) => i.accountId === selectedAccount.id);
    const openIssues = issues.filter((i) => i.status !== 'Resolved' && i.status !== 'Closed');
    const commitments = workspace.commitments.filter((c) => c.accountId === selectedAccount.id);
    const activeCommitments = commitments.filter(
      (c) => c.status !== 'Completed' && c.status !== 'Cancelled'
    );

    const sentimentChartData = [...interactions]
      .reverse()
      .map((i) => ({
        date: new Date(i.occurredAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        score: i.analysis.sentimentScore,
        title: i.title,
      }));

    // Unified activity timeline
    const timelineItems = [
      ...interactions.map((i) => ({
        id: `int_${i.id}`,
        date: i.occurredAt,
        kind: term.interactionSingular,
        title: i.title,
        detail: `${i.channel} · ${i.analysis.overallSentiment} (${i.analysis.sentimentScore >= 0 ? '+' : ''}${i.analysis.sentimentScore})`,
        onClick: () => navigateToInteraction(i.id),
      })),
      ...issues.map((iss) => ({
        id: `iss_${iss.id}`,
        date: iss.updatedAt,
        kind: term.issueSingular,
        title: `${iss.id}: ${iss.title}`,
        detail: `${iss.status} · ${iss.severity} severity · Owner: ${iss.ownerName}`,
        onClick: () => navigateToIssue(iss.id),
      })),
      ...commitments.map((c) => ({
        id: `cmt_${c.id}`,
        date: c.updatedAt,
        kind: term.commitmentSingular,
        title: `${c.id}: ${c.description}`,
        detail: `${c.status} · Due ${c.dueDate} · ${c.ownerName}`,
        onClick: () => setActiveModule('commitments'),
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return (
      <div className="space-y-6">
        {/* Top bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedAccountId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to all {term.accountPlural}
            </button>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
                {selectedAccount.name}
              </h1>
              <StatusText
                tone={statusToneForQualification(selectedAccount.relationshipStatus)}
                label={selectedAccount.relationshipStatus}
              />
            </div>
            <p className="text-xs text-slate-500">
              {selectedAccount.industry} · {selectedAccount.segment} · {selectedAccount.region} ·
              Owner: <span className="text-slate-800 font-medium">{selectedAccount.ownerName}</span> ·
              Customer since {formatDateOnly(selectedAccount.customerSince)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => openEditModal(selectedAccount)}>
              <Edit3 className="w-3.5 h-3.5" />
              Edit {term.accountSingular}
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={() => openAnalyzeModal(selectedAccount.id)}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Add &amp; Analyze {term.interactionSingular}
            </Button>
          </div>
        </div>

        {/* Account Summary + Explainable Health Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Panel className="lg:col-span-5">
            <SectionHeader
              title="Explainable Health Score"
              description="Recalculated live from configured weighted factors"
            />
            {health && (
              <div className="p-5 space-y-4">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <span className="text-3xl font-semibold font-mono tabular-nums text-slate-900">
                      {health.overallScore}
                    </span>
                    <span className="text-sm text-slate-400 font-mono"> / 100</span>
                  </div>
                  <div className="text-right">
                    <StatusText
                      tone={statusToneForQualification(health.category)}
                      label={health.category}
                    />
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                      Trend: {health.trendDelta >= 0 ? '+' : ''}
                      {health.trendDelta} pts vs prior
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  {health.factors.map((f) => (
                    <div key={f.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 font-medium">
                          {f.label}{' '}
                          <span className="text-slate-400 font-normal">({f.weightPct}%)</span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-800">{f.rawScore}/100</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                        <div
                          className={`h-full ${
                            f.rawScore >= 75
                              ? 'bg-emerald-600'
                              : f.rawScore >= 55
                                ? 'bg-amber-500'
                                : 'bg-red-600'
                          }`}
                          style={{ width: `${Math.max(3, f.rawScore)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500">{f.explanation}</p>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-semibold text-slate-900">Recommended Next Best Action</p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {health.recommendedNextBestAction}
                  </p>
                </div>
              </div>
            )}
          </Panel>

          <div className="lg:col-span-7 space-y-5">
            <Panel>
              <SectionHeader
                title="Account Overview & Observed Risk Signals"
                description="Context summary and strictly observed operational signals"
              />
              <div className="p-5 space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">{selectedAccount.summary}</p>
                {health && health.observedRiskSignals.length > 0 && (
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-xs font-semibold text-slate-900 mb-2">
                      Observed Risk Indicators
                    </p>
                    <ul className="space-y-1.5">
                      {health.observedRiskSignals.map((sig, idx) => (
                        <li key={idx} className="text-xs text-amber-900 flex items-start gap-2">
                          <span className="text-amber-600 mt-0.5">•</span>
                          <span>{sig}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Panel>

            <Panel>
              <SectionHeader
                title="Sentiment History"
                description="Sentiment score progression across recorded interactions"
              />
              <div className="p-5 h-[200px]">
                {sentimentChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sentimentChartData} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                      <YAxis domain={[-100, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '6px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#1D4ED8"
                        strokeWidth={2}
                        dot={{ r: 3.5, fill: '#1D4ED8' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    title="No interactions yet"
                    description="Add and analyze an interaction to establish sentiment history."
                  />
                )}
              </div>
            </Panel>
          </div>
        </div>

        {/* Stakeholders + Open Issues + Outstanding Commitments */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Panel>
            <SectionHeader title={`Key Contacts (${contacts.length})`} />
            <div className="divide-y divide-slate-100">
              {contacts.map((c) => (
                <div key={c.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">{c.name}</p>
                    <span className="text-[11px] text-slate-500">{c.influenceLevel}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{c.title}</p>
                  <p className="text-[11px] text-slate-500 font-mono mt-1">{c.email}</p>
                </div>
              ))}
              {contacts.length === 0 && (
                <div className="px-5 py-6 text-xs text-slate-500 text-center">No contacts logged.</div>
              )}
            </div>
          </Panel>

          <Panel>
            <SectionHeader
              title={`Open ${term.issuePlural} (${openIssues.length})`}
              action={
                <Button variant="ghost" size="sm" onClick={() => setActiveModule('issues')}>
                  Manage
                </Button>
              }
            />
            <div className="divide-y divide-slate-100">
              {openIssues.map((iss) => (
                <button
                  key={iss.id}
                  type="button"
                  onClick={() => navigateToIssue(iss.id)}
                  className="w-full text-left px-5 py-3 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-900 truncate">
                      <span className="font-mono text-slate-400 mr-1">{iss.id}</span>
                      {iss.title}
                    </span>
                    <StatusText tone={statusToneForQualification(iss.status)} label={iss.status} />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {iss.severity} · {iss.ownerName}
                    </span>
                    <span className="font-mono">Due {formatDateOnly(iss.targetResolutionDate)}</span>
                  </div>
                </button>
              ))}
              {openIssues.length === 0 && (
                <div className="px-5 py-6 text-xs text-slate-500 text-center">
                  No open issues on this account.
                </div>
              )}
            </div>
          </Panel>

          <Panel>
            <SectionHeader
              title={`Active ${term.commitmentPlural} (${activeCommitments.length})`}
              action={
                <Button variant="ghost" size="sm" onClick={() => setActiveModule('commitments')}>
                  Tracker
                </Button>
              }
            />
            <div className="divide-y divide-slate-100">
              {activeCommitments.map((c) => (
                <div key={c.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-slate-800 leading-snug">{c.description}</p>
                    <StatusText tone={statusToneForQualification(c.status)} label={c.status} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {c.ownerName} ({c.ownerParty})
                    </span>
                    <span className="font-mono">Due {formatDateOnly(c.dueDate)}</span>
                  </div>
                </div>
              ))}
              {activeCommitments.length === 0 && (
                <div className="px-5 py-6 text-xs text-slate-500 text-center">
                  No outstanding commitments.
                </div>
              )}
            </div>
          </Panel>
        </div>

        {/* Interactions History + Unified Activity Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Panel className="lg:col-span-7 overflow-hidden">
            <SectionHeader
              title={`${term.interactionSingular} History (${interactions.length})`}
              description="Click any record to inspect full AI intelligence and approve actions"
            />
            <div className="divide-y divide-slate-100">
              {interactions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToInteraction(item.id)}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                    <span className="text-[11px] font-mono text-slate-500">
                      {formatShortDate(item.occurredAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                    {item.analysis.executiveSummary}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px]">
                    <span className="text-slate-500">{item.channel}</span>
                    <SentimentText
                      sentiment={item.analysis.overallSentiment}
                      score={item.analysis.sentimentScore}
                    />
                    <UrgencyText level={item.analysis.urgency} />
                    <StatusText
                      tone={item.analysis.humanReviewed ? 'ok' : 'warn'}
                      label={item.analysis.humanReviewed ? 'Human Reviewed' : 'Needs Review'}
                    />
                  </div>
                </button>
              ))}
            </div>
          </Panel>

          <Panel className="lg:col-span-5">
            <SectionHeader
              title="Unified Activity Timeline"
              description="Chronological log across interactions, issues, and commitments"
            />
            <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
              {timelineItems.slice(0, 14).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={ev.onClick}
                  className="w-full text-left px-5 py-3 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-medium uppercase tracking-wider text-slate-600">
                      {ev.kind}
                    </span>
                    <span className="font-mono tabular-nums">{formatShortDate(ev.date)}</span>
                  </div>
                  <p className="text-xs font-medium text-slate-900 mt-0.5 truncate">{ev.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{ev.detail}</p>
                </button>
              ))}
            </div>
          </Panel>
        </div>

        {/* Account Edit Modal */}
        {renderAccountModal()}
      </div>
    );
  }

  function renderAccountModal() {
    return (
      <Modal
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        title={
          modalMode === 'edit'
            ? `Edit ${term.accountSingular}`
            : `Create ${term.accountSingular}`
        }
        description="Maintain customer metadata, segment, industry classification, and executive ownership."
      >
        <form onSubmit={handleSaveAccount} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <InputLabel htmlFor="acc-name">{term.accountSingular} Name</InputLabel>
              <input
                id="acc-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className={INPUT_CLASS}
                placeholder="e.g., Horizon Medical Systems"
              />
            </div>
            <div>
              <InputLabel htmlFor="acc-industry">Industry</InputLabel>
              <select
                id="acc-industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value as IndustryName)}
                className={INPUT_CLASS}
              >
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <InputLabel htmlFor="acc-segment">Segment</InputLabel>
              <select
                id="acc-segment"
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className={INPUT_CLASS}
              >
                {workspace!.config.customerSegments.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <InputLabel htmlFor="acc-status">Lifecycle Stage</InputLabel>
              <select
                id="acc-status"
                value={relationshipStatus}
                onChange={(e) => setRelationshipStatus(e.target.value as RelationshipStatus)}
                className={INPUT_CLASS}
              >
                {RELATIONSHIP_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <InputLabel htmlFor="acc-owner">Account Owner</InputLabel>
              <select
                id="acc-owner"
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                className={INPUT_CLASS}
              >
                {workspace!.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <InputLabel htmlFor="acc-region">Region</InputLabel>
            <input
              id="acc-region"
              type="text"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <InputLabel htmlFor="acc-summary">Account Summary</InputLabel>
            <textarea
              id="acc-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className={INPUT_CLASS}
              placeholder="Deployment scope, operational footprint, and strategic context..."
            />
          </div>

          {modalMode === 'create' && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <p className="text-xs font-semibold text-slate-900">Primary Stakeholder (Optional)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Contact Name"
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  value={contactTitle}
                  onChange={(e) => setContactTitle(e.target.value)}
                  placeholder="Title / Role"
                  className={INPUT_CLASS}
                />
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Email"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setModalMode(null)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={busy}>
              {modalMode === 'edit' ? 'Save Changes' : `Create ${term.accountSingular}`}
            </Button>
          </div>
        </form>
      </Modal>
    );
  }

  // =========================================================================
  // ACCOUNTS PORTFOLIO DIRECTORY
  // =========================================================================
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            {term.accountPlural} (360° Directory)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Select any {term.accountSingular.toLowerCase()} to inspect full interaction intelligence,
            weighted health drivers, open issues, and commitments.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <Plus className="w-3.5 h-3.5" />
          New {term.accountSingular}
        </Button>
      </div>

      {/* Filters */}
      <Panel className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${term.accountPlural.toLowerCase()}, industry, owner...`}
              className={`${INPUT_CLASS} pl-9 text-xs`}
            />
          </div>
          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs`}
          >
            <option value="ALL">All Industries</option>
            {INDUSTRIES.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
          <select
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs`}
          >
            <option value="ALL">All Health States</option>
            <option value="Healthy">Healthy</option>
            <option value="Watchlist">Watchlist</option>
            <option value="At Risk">At Risk</option>
          </select>
          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs`}
          >
            <option value="ALL">All Owners</option>
            {workspace.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>
      </Panel>

      {/* Accounts Table */}
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-4">{term.accountSingular}</th>
                <th className="py-2.5 px-4">Industry</th>
                <th className="py-2.5 px-4">Stage</th>
                <th className="py-2.5 px-4">Health Score</th>
                <th className="py-2.5 px-4 text-right">{term.interactionPlural}</th>
                <th className="py-2.5 px-4 text-right">Open {term.issuePlural}</th>
                <th className="py-2.5 px-4 text-right">Overdue</th>
                <th className="py-2.5 px-4">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredAccounts.map((acc) => {
                const h = workspace.healthByAccount[acc.id];
                const intCount = workspace.interactions.filter((i) => i.accountId === acc.id).length;
                const openIss = workspace.issues.filter(
                  (i) => i.accountId === acc.id && i.status !== 'Resolved' && i.status !== 'Closed'
                ).length;
                const overdue = workspace.commitments.filter(
                  (c) => c.accountId === acc.id && c.status === 'Overdue'
                ).length;
                return (
                  <tr
                    key={acc.id}
                    onClick={() => setSelectedAccountId(acc.id)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                        <div>
                          <div className="font-semibold text-slate-900">{acc.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {acc.segment} · {acc.region}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{acc.industry}</td>
                    <td className="py-3.5 px-4">
                      <StatusText
                        tone={statusToneForQualification(acc.relationshipStatus)}
                        label={acc.relationshipStatus}
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      {h && <HealthScoreInline score={h.overallScore} category={h.category} />}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {intCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {openIss}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono tabular-nums ${
                        overdue > 0 ? 'text-red-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {overdue}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">{acc.ownerName}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filteredAccounts.length === 0 && (
          <EmptyState
            title={`No matching ${term.accountPlural.toLowerCase()}`}
            description="Adjust search or filter criteria, or create a new customer account."
            action={
              <Button variant="primary" size="sm" onClick={openCreateModal}>
                Create {term.accountSingular}
              </Button>
            }
          />
        )}
      </Panel>

      {renderAccountModal()}
    </div>
  );
}
