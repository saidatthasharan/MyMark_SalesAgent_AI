import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { CiRole, IndustryPresetId, SupportedCiLanguage } from '../../types/ci';
import {
  Banner,
  Button,
  CollapsibleSection,
  ConfirmDialog,
  INPUT_CLASS,
  InputLabel,
  PaginationBar,
  Panel,
  SectionHeader,
  StatusText,
  formatLabel,
  formatShortDate,
} from '../../components/ui/Primitives';
import { getConnectorStatusMeta, getRoleDisplayName } from '../../lib/businessLabels';

type SettingsTab =
  | 'profile'
  | 'industry'
  | 'rules'
  | 'access'
  | 'systems'
  | 'notifications'
  | 'activity';

interface NotificationPrefs {
  dailyDigest: boolean;
  negativeFeedbackAlert: boolean;
  pendingApprovalReminder: boolean;
  ruleConflictAlert: boolean;
}

const NOTIFICATION_STORAGE_KEY = 'mymark_ci_notification_prefs_v1';
const AUDIT_PAGE_SIZE = 10;

const ROLE_DESCRIPTIONS: { role: CiRole; summary: string }[] = [
  { role: 'tenant_admin', summary: 'Full access to organisation settings, rules, approvals and activity history.' },
  { role: 'ops_manager', summary: 'Manages daily operations, rules, escalations and recommended actions.' },
  { role: 'approver', summary: 'Reviews and approves recommended actions before sending to connected systems.' },
  { role: 'analyst', summary: 'Analyses conversations, feedback trends and quality checks.' },
  { role: 'reviewer', summary: 'Reviews conversations, verifies customer matches and marks items reviewed.' },
  { role: 'auditor', summary: 'Read-only access to conversations, rules and full activity history.' },
];

function loadNotificationPrefs(): NotificationPrefs {
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as NotificationPrefs;
  } catch {
    // Fallback to defaults if storage unavailable
  }
  return {
    dailyDigest: true,
    negativeFeedbackAlert: true,
    pendingApprovalReminder: true,
    ruleConflictAlert: true,
  };
}

export function CiSettingsPage() {
  const {
    workspace,
    busyAction,
    activeRole,
    activeTenantId,
    setActiveRole,
    setActiveTenantId,
    setActiveModule,
    updateTenantConfig,
    resetWorkspace,
  } = useCi();

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  // Form states synced with tenantConfig
  const [orgName, setOrgName] = useState('');
  const [reportingLanguage, setReportingLanguage] = useState<SupportedCiLanguage>('en');
  const [minCohortSize, setMinCohortSize] = useState('5');
  const [retentionDays, setRetentionDays] = useState('90');
  const [industryPresetId, setIndustryPresetId] = useState<IndustryPresetId>('enterprise_saas');
  const [industryDomain, setIndustryDomain] = useState('');
  const [customerLabel, setCustomerLabel] = useState('Customer');
  const [interactionLabel, setInteractionLabel] = useState('Conversation');
  const [findingLabel, setFindingLabel] = useState('Finding');
  const [handoffLabel, setHandoffLabel] = useState('Recommended Action');
  const [requireCrmApproval, setRequireCrmApproval] = useState(true);
  const [requireResolveIqApproval, setRequireResolveIqApproval] = useState(true);
  const [flagUnknownCategory, setFlagUnknownCategory] = useState(true);
  const [strictVerifiedMatch, setStrictVerifiedMatch] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Notification preferences (saved locally)
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());
  const [notifSavedMsg, setNotifSavedMsg] = useState(false);

  // Activity history search & pagination
  const [auditSearch, setAuditSearch] = useState('');
  const [auditPage, setAuditPage] = useState(1);

  // Reset confirmation modal
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  useEffect(() => {
    if (!workspace) return;
    const cfg = workspace.tenantConfig;
    setOrgName(cfg.organizationName);
    setReportingLanguage(cfg.reportingLanguage);
    setMinCohortSize(String(cfg.minCohortSize));
    setRetentionDays(String(cfg.retentionDays));
    setIndustryPresetId(cfg.industryPresetId);
    setIndustryDomain(cfg.industryDomain);
    setCustomerLabel(cfg.terminology.customerLabel);
    setInteractionLabel(cfg.terminology.interactionLabel);
    setFindingLabel(cfg.terminology.findingLabel);
    setHandoffLabel(cfg.terminology.handoffLabel);
    setRequireCrmApproval(cfg.workflowSettings.requireApprovalForCrmPublication);
    setRequireResolveIqApproval(cfg.workflowSettings.requireApprovalForResolveIqHandoff);
    setFlagUnknownCategory(cfg.workflowSettings.flagUnknownCategoryForHumanReview);
    setStrictVerifiedMatch(cfg.workflowSettings.strictVerifiedIdCorrelation);
  }, [workspace]);

  const filteredAuditLogs = useMemo(() => {
    const logs = workspace?.auditLogs ?? [];
    const q = auditSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.actorEmail.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.resourceType.toLowerCase().includes(q)
    );
  }, [workspace, auditSearch]);

  const totalAuditPages = Math.max(1, Math.ceil(filteredAuditLogs.length / AUDIT_PAGE_SIZE));
  const safeAuditPage = Math.min(auditPage, totalAuditPages);
  const paginatedAuditLogs = useMemo(
    () =>
      filteredAuditLogs.slice(
        (safeAuditPage - 1) * AUDIT_PAGE_SIZE,
        safeAuditPage * AUDIT_PAGE_SIZE
      ),
    [filteredAuditLogs, safeAuditPage]
  );

  if (!workspace) return null;

  const canEditSettings = workspace.principal.role === 'tenant_admin';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsedCohort = Number(minCohortSize);
    const parsedRetention = Number(retentionDays);
    if (orgName.trim().length < 2) {
      setFormError('Please enter your organisation name.');
      return;
    }
    if (Number.isNaN(parsedCohort) || parsedCohort < 1) {
      setFormError('Minimum conversations for percentage trends must be at least 1.');
      return;
    }
    if (Number.isNaN(parsedRetention) || parsedRetention < 7) {
      setFormError('Data retention period must be at least 7 days.');
      return;
    }
    await updateTenantConfig({
      organizationName: orgName.trim(),
      reportingLanguage,
      minCohortSize: parsedCohort,
      retentionDays: parsedRetention,
    });
  };

  const handleSaveIndustry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    await updateTenantConfig({
      industryPresetId,
      industryDomain: industryDomain.trim() || workspace.tenantConfig.industryDomain,
      terminology: {
        customerLabel: customerLabel.trim() || 'Customer',
        interactionLabel: interactionLabel.trim() || 'Conversation',
        findingLabel: findingLabel.trim() || 'Finding',
        handoffLabel: handoffLabel.trim() || 'Recommended Action',
      },
    });
  };

  const handleSaveWorkflows = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateTenantConfig({
      workflowSettings: {
        requireApprovalForCrmPublication: requireCrmApproval,
        requireApprovalForResolveIqHandoff: requireResolveIqApproval,
        flagUnknownCategoryForHumanReview: flagUnknownCategory,
        strictVerifiedIdCorrelation: strictVerifiedMatch,
      },
    });
  };

  const handleSaveNotifications = () => {
    try {
      window.localStorage.setItem(NOTIFICATION_STORAGE_KEY, JSON.stringify(notifPrefs));
    } catch {
      // Ignore storage write restriction
    }
    setNotifSavedMsg(true);
    setTimeout(() => setNotifSavedMsg(false), 3000);
  };

  const handleConfirmReset = async () => {
    await resetWorkspace();
    setResetConfirmOpen(false);
  };

  const tabs: { key: SettingsTab; label: string }[] = [
    { key: 'profile', label: 'Organisation profile' },
    { key: 'industry', label: 'Industry & terminology' },
    { key: 'rules', label: 'Business rules & approvals' },
    { key: 'access', label: 'User access' },
    { key: 'systems', label: 'Connected systems' },
    { key: 'notifications', label: 'Notifications' },
    { key: 'activity', label: 'Activity history' },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Organisation Settings</h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure your organisation profile, industry vocabulary, approval rules, notifications and
          activity history.
        </p>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setFormError(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {!canEditSettings && ['profile', 'industry', 'rules'].includes(activeTab) && (
        <Banner
          tone="info"
          title="Read-only settings"
          message={`You are viewing settings as ${getRoleDisplayName(workspace.principal.role)}. Only Administrators can save organisation-wide changes.`}
        />
      )}

      {/* 1. Organisation Profile */}
      {activeTab === 'profile' && (
        <Panel>
          <SectionHeader
            title="Organisation Profile"
            description="Basic details used across reports, conversation summaries and feedback trends."
          />
          <form onSubmit={(e) => void handleSaveProfile(e)} className="p-5 space-y-4">
            {formError && <Banner tone="error" title="Please check the form" message={formError} />}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <InputLabel htmlFor="org-name">Organisation name</InputLabel>
                <input
                  id="org-name"
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="reporting-lang">Default summary language</InputLabel>
                <select
                  id="reporting-lang"
                  value={reportingLanguage}
                  onChange={(e) => setReportingLanguage(e.target.value as SupportedCiLanguage)}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="te">Telugu</option>
                  <option value="ta">Tamil</option>
                  <option value="kn">Kannada</option>
                  <option value="ml">Malayalam</option>
                </select>
              </div>
              <div>
                <InputLabel
                  htmlFor="min-cohort"
                  hint="Prevents misleading percentages on small samples"
                >
                  Minimum conversations for trend percentages
                </InputLabel>
                <input
                  id="min-cohort"
                  type="number"
                  min={1}
                  value={minCohortSize}
                  onChange={(e) => setMinCohortSize(e.target.value)}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="retention-days">Conversation retention (days)</InputLabel>
                <input
                  id="retention-days"
                  type="number"
                  min={7}
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(e.target.value)}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            {canEditSettings && (
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <Button variant="primary" size="sm" type="submit" loading={busyAction === 'tenant_cfg'}>
                  Save profile
                </Button>
              </div>
            )}
          </form>
        </Panel>
      )}

      {/* 2. Industry & Terminology */}
      {activeTab === 'industry' && (
        <Panel>
          <SectionHeader
            title="Industry & Terminology"
            description="Tailor conversation categories and labels to match how your business speaks."
          />
          <form onSubmit={(e) => void handleSaveIndustry(e)} className="p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <InputLabel htmlFor="industry-preset">Industry profile</InputLabel>
                <select
                  id="industry-preset"
                  value={industryPresetId}
                  onChange={(e) => {
                    const nextId = e.target.value as IndustryPresetId;
                    setIndustryPresetId(nextId);
                    const preset = workspace.availableIndustryPresets.find(
                      (p) => p.presetId === nextId
                    );
                    if (preset) setIndustryDomain(preset.label);
                  }}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                >
                  {workspace.availableIndustryPresets.map((p) => (
                    <option key={p.presetId} value={p.presetId}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <InputLabel htmlFor="industry-domain">Business sector display name</InputLabel>
                <input
                  id="industry-domain"
                  type="text"
                  value={industryDomain}
                  onChange={(e) => setIndustryDomain(e.target.value)}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
              <div>
                <InputLabel htmlFor="term-customer">Term for Customer</InputLabel>
                <input
                  id="term-customer"
                  type="text"
                  value={customerLabel}
                  onChange={(e) => setCustomerLabel(e.target.value)}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="term-conv">Term for Conversation</InputLabel>
                <input
                  id="term-conv"
                  type="text"
                  value={interactionLabel}
                  onChange={(e) => setInteractionLabel(e.target.value)}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="term-finding">Term for Insight</InputLabel>
                <input
                  id="term-finding"
                  type="text"
                  value={findingLabel}
                  onChange={(e) => setFindingLabel(e.target.value)}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="term-handoff">Term for Handoff</InputLabel>
                <input
                  id="term-handoff"
                  type="text"
                  value={handoffLabel}
                  onChange={(e) => setHandoffLabel(e.target.value)}
                  disabled={!canEditSettings}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {canEditSettings && (
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <Button variant="primary" size="sm" type="submit" loading={busyAction === 'tenant_cfg'}>
                  Save industry settings
                </Button>
              </div>
            )}
          </form>
        </Panel>
      )}

      {/* 3. Business Rules & Approvals */}
      {activeTab === 'rules' && (
        <Panel>
          <SectionHeader
            title="Approval & Review Safeguards"
            description="Control when human review is required before updates are shared with connected systems."
            action={
              <Button variant="secondary" size="sm" onClick={() => setActiveModule('policies')}>
                Manage business rules
              </Button>
            }
          />
          <form onSubmit={(e) => void handleSaveWorkflows(e)} className="p-5 space-y-4">
            <div className="divide-y divide-slate-100">
              <label className="py-3 flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Require approval before updating MyMark CRM
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Managers confirm conversation summaries before they appear on customer records.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={requireCrmApproval}
                  disabled={!canEditSettings}
                  onChange={(e) => setRequireCrmApproval(e.target.checked)}
                  className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
              </label>

              <label className="py-3 flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Require approval before sending issues to MyMark ResolveIQ
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Recommended escalations wait for confirmation before creating support issues.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={requireResolveIqApproval}
                  disabled={!canEditSettings}
                  onChange={(e) => setRequireResolveIqApproval(e.target.checked)}
                  className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
              </label>

              <label className="py-3 flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Flag unclear topics for team review
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    When a conversation does not match a clear category, route it for a quick check.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={flagUnknownCategory}
                  disabled={!canEditSettings}
                  onChange={(e) => setFlagUnknownCategory(e.target.checked)}
                  className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
              </label>

              <label className="py-3 flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Require verified customer ID before linking records
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Prevents accidentally matching two customers who share the same name.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={strictVerifiedMatch}
                  disabled={!canEditSettings}
                  onChange={(e) => setStrictVerifiedMatch(e.target.checked)}
                  className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
              </label>
            </div>

            {canEditSettings && (
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <Button variant="primary" size="sm" type="submit" loading={busyAction === 'tenant_cfg'}>
                  Save approval settings
                </Button>
              </div>
            )}
          </form>
        </Panel>
      )}

      {/* 4. User Access */}
      {activeTab === 'access' && (
        <Panel>
          <SectionHeader
            title="User Access & Roles"
            description="Your current access level and how team roles control approvals and settings."
          />
          <div className="p-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <p className="text-slate-500">Signed in as</p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">
                {workspace.principal.displayName} ({workspace.principal.email})
              </p>
            </div>
            <StatusText
              tone="accent"
              label={getRoleDisplayName(workspace.principal.role)}
            />
          </div>
          <div className="divide-y divide-slate-200/80">
            {ROLE_DESCRIPTIONS.map((item) => (
              <div
                key={item.role}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <span className="font-semibold text-slate-900">
                  {getRoleDisplayName(item.role)}
                </span>
                <span className="text-slate-600">{item.summary}</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* 5. Connected Systems Summary */}
      {activeTab === 'systems' && (
        <Panel>
          <SectionHeader
            title="Connected Systems Summary"
            description="Quick overview of business system connections."
            action={
              <Button variant="primary" size="sm" onClick={() => setActiveModule('integrations')}>
                Open Connected Business Systems
              </Button>
            }
          />
          <div className="divide-y divide-slate-200/80">
            {workspace.connectors.map((c) => {
              const status = getConnectorStatusMeta(c.status);
              return (
                <div
                  key={c.connectorId}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    <p className="text-slate-500 mt-0.5">{c.environmentLabel}</p>
                  </div>
                  <StatusText tone={status.tone} label={status.label} />
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {/* 6. Notifications */}
      {activeTab === 'notifications' && (
        <Panel>
          <SectionHeader
            title="Notification Preferences"
            description="Choose which alerts you want to receive in this browser workspace."
          />
          <div className="p-5 space-y-4">
            {notifSavedMsg && (
              <Banner
                tone="success"
                title="Preferences saved"
                message="Your notification preferences have been updated."
              />
            )}
            <div className="divide-y divide-slate-100">
              {(
                [
                  {
                    key: 'dailyDigest',
                    title: 'Daily conversation summary',
                    desc: 'A morning digest of newly analysed conversations and key trends.',
                  },
                  {
                    key: 'negativeFeedbackAlert',
                    title: 'Negative or urgent customer feedback',
                    desc: 'Immediate highlight when a customer expresses frustration or urgent escalation.',
                  },
                  {
                    key: 'pendingApprovalReminder',
                    title: 'Pending approval reminders',
                    desc: 'Reminder when recommended CRM or ResolveIQ actions await manager sign-off.',
                  },
                  {
                    key: 'ruleConflictAlert',
                    title: 'Business rule conflict alerts',
                    desc: 'Notify when two company guidelines conflict and need human judgement.',
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="py-3 flex items-start justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifPrefs[item.key]}
                    onChange={(e) =>
                      setNotifPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <Button variant="primary" size="sm" onClick={handleSaveNotifications}>
                Save notification preferences
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {/* 7. Activity History (Paginated) */}
      {activeTab === 'activity' && (
        <Panel>
          <SectionHeader
            title="Activity History"
            description="Complete record of conversation reviews, rule updates, approvals and handoffs."
            action={
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={auditSearch}
                  onChange={(e) => {
                    setAuditSearch(e.target.value);
                    setAuditPage(1);
                  }}
                  placeholder="Search activity..."
                  aria-label="Search activity history"
                  className="rounded-md border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none w-52"
                />
              </div>
            }
          />
          {paginatedAuditLogs.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500">
              No matching activity entries found.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                      <th className="py-3 px-4">Date &amp; Time</th>
                      <th className="py-3 px-4">Team Member</th>
                      <th className="py-3 px-4">Activity</th>
                      <th className="py-3 px-4">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80">
                    {paginatedAuditLogs.map((entry) => (
                      <tr key={entry.auditId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                          {formatShortDate(entry.timestamp)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-medium text-slate-900">{entry.actorEmail}</p>
                          <p className="text-[11px] text-slate-500">
                            {getRoleDisplayName(entry.actorRole)}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-slate-800 leading-relaxed">{entry.details}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatLabel(entry.action)}
                          </p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusText
                            tone={
                              entry.outcome === 'success'
                                ? 'ok'
                                : entry.outcome === 'duplicate_ignored'
                                  ? 'neutral'
                                  : 'error'
                            }
                            label={
                              entry.outcome === 'success'
                                ? 'Completed'
                                : entry.outcome === 'duplicate_ignored'
                                  ? 'Duplicate skipped'
                                  : entry.outcome === 'blocked'
                                    ? 'Blocked'
                                    : 'Not permitted'
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={safeAuditPage}
                totalPages={totalAuditPages}
                totalItems={filteredAuditLogs.length}
                pageSize={AUDIT_PAGE_SIZE}
                onPageChange={setAuditPage}
              />
            </>
          )}
        </Panel>
      )}

      {/* Technical Sandbox & Administrator Controls hidden by default */}
      <Panel>
        <CollapsibleSection
          title="Advanced & Administrator Controls"
          summary="Practice role testing, workspace isolation and sandbox reset (optional)"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed">{workspace.storageStatus.disclosure}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <InputLabel htmlFor="sandbox-role">Preview as role (sandbox testing)</InputLabel>
                <select
                  id="sandbox-role"
                  value={activeRole}
                  onChange={(e) => setActiveRole(e.target.value as CiRole)}
                  className={INPUT_CLASS}
                >
                  {ROLE_DESCRIPTIONS.map((r) => (
                    <option key={r.role} value={r.role}>
                      {getRoleDisplayName(r.role)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <InputLabel htmlFor="sandbox-tenant">Practice workspace ID</InputLabel>
                <select
                  id="sandbox-tenant"
                  value={activeTenantId}
                  onChange={(e) => setActiveTenantId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="tenant_mymark_sandbox">Primary Sandbox Workspace</option>
                  <option value="tenant_secondary_isolation">Secondary Isolation Workspace</option>
                </select>
              </div>
            </div>

            {canEditSettings && (
              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">Reset practice workspace</p>
                  <p className="text-slate-500 mt-0.5">
                    Clears sample conversations, actions and quality checks in this sandbox.
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  loading={busyAction === 'reset'}
                  onClick={() => setResetConfirmOpen(true)}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset workspace
                </Button>
              </div>
            )}
          </div>
        </CollapsibleSection>
      </Panel>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => void handleConfirmReset()}
        title="Reset practice workspace?"
        description="This will remove all conversations, recommended actions, and quality check runs in the current practice workspace and restore default settings."
        confirmLabel="Yes, reset workspace"
        confirmVariant="danger"
        loading={busyAction === 'reset'}
      />
    </div>
  );
}
