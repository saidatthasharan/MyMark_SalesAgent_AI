import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { PolicyApprovalStatus } from '../../types/ci';
import {
  Banner,
  Button,
  CollapsibleSection,
  EmptyState,
  HelpTooltip,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
  StatusText,
  formatDateOnly,
  formatLabel,
} from '../../components/ui/Primitives';
import { CONTEXTUAL_HELP, getRuleStatusMeta } from '../../lib/businessLabels';

export function CiPoliciesPage() {
  const { workspace, busyAction, addPolicy, updatePolicyStatus, openConversation } = useCi();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PolicyApprovalStatus | 'all'>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add business rule form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Customer Service');
  const [department, setDepartment] = useState('Customer Operations');
  const [clauseHeading, setClauseHeading] = useState('');
  const [clauseBody, setClauseBody] = useState('');
  const [slaHours, setSlaHours] = useState('24');
  const [approvalStatus, setApprovalStatus] = useState<PolicyApprovalStatus>('approved');
  const [formError, setFormError] = useState<string | null>(null);

  const recentRuleChecks = useMemo(() => {
    if (!workspace) return [];
    return workspace.interactions
      .map((item) => {
        const analysis = workspace.analyses[item.interactionId];
        if (!analysis) return null;
        const evalRes = analysis.policyEvaluation;
        const customerName =
          item.correlation.crmRecord?.fullName ||
          item.identityClaims.claimedName ||
          item.externalInteractionId;
        return {
          interactionId: item.interactionId,
          externalId: item.externalInteractionId,
          customerName,
          appliedRules: evalRes.appliedPolicies,
          conflicts: evalRes.conflicts,
          policyGap: evalRes.policyGapDetected,
          policyGapMessage: evalRes.policyGapMessage,
          requiresReview: evalRes.requiresHumanReview,
          slaBreachedConfirmed: evalRes.slaBreachedConfirmed,
          slaTargetHours: evalRes.slaTargetHours,
          evidenceCount: analysis.evidenceReferences.length,
        };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row));
  }, [workspace]);

  const filteredRules = useMemo(() => {
    if (!workspace) return [];
    const q = search.trim().toLowerCase();
    return workspace.policies.filter((pol) => {
      if (statusFilter !== 'all' && pol.approvalStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        pol.title.toLowerCase().includes(q) ||
        pol.category.toLowerCase().includes(q) ||
        pol.department.toLowerCase().includes(q) ||
        pol.sections.some(
          (s) => s.heading.toLowerCase().includes(q) || s.body.toLowerCase().includes(q)
        )
      );
    });
  }, [workspace, search, statusFilter]);

  if (!workspace) return null;

  const canManageRules = ['tenant_admin', 'ops_manager', 'approver'].includes(
    workspace.principal.role
  );

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 4) {
      setFormError('Please enter a clear rule title (at least 4 characters).');
      return;
    }
    if (clauseBody.trim().length < 12) {
      setFormError('Please describe the rule guideline in at least 12 characters.');
      return;
    }

    const parsedSla = slaHours.trim() ? Number(slaHours) : undefined;
    if (parsedSla !== undefined && (Number.isNaN(parsedSla) || parsedSla <= 0)) {
      setFormError('Response target hours must be a positive number.');
      return;
    }

    const docId = `RULE-${Math.floor(1000 + Math.random() * 9000)}`;
    await addPolicy({
      docId,
      title: title.trim(),
      category: category.trim() || 'General',
      department: department.trim() || 'Operations',
      clauseHeading: clauseHeading.trim() || title.trim(),
      clauseBody: clauseBody.trim(),
      slaHours: parsedSla,
      approvalStatus,
    });

    setTitle('');
    setClauseHeading('');
    setClauseBody('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Business Rules &amp; Guidelines
            </h1>
            <HelpTooltip label="Business rules" explanation={CONTEXTUAL_HELP.businessRules} />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            See which company guidelines were checked on recent conversations and manage active
            service standards.
          </p>
        </div>
        {canManageRules && (
          <Button
            variant={showAddForm ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => {
              setFormError(null);
              setShowAddForm((v) => !v);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddForm ? 'Close form' : 'Add a business rule'}
          </Button>
        )}
      </div>

      {/* Add Business Rule Form */}
      {showAddForm && canManageRules && (
        <Panel>
          <SectionHeader
            title="Add a business rule"
            description="Only active rules are automatically applied when analysing customer conversations."
          />
          <form onSubmit={(e) => void handleCreateRule(e)} className="p-5 space-y-4">
            {formError && <Banner tone="error" title="Please check the form" message={formError} />}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <InputLabel htmlFor="rule-title">Rule title</InputLabel>
                <input
                  id="rule-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Priority billing response standard"
                  className={INPUT_CLASS}
                  required
                />
              </div>
              <div>
                <InputLabel htmlFor="rule-category">Topic area</InputLabel>
                <input
                  id="rule-category"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g. Billing, Support, Compliance"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="rule-dept">Responsible team</InputLabel>
                <input
                  id="rule-dept"
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Customer Operations"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <InputLabel htmlFor="rule-heading" hint="Optional">
                  Short guideline heading
                </InputLabel>
                <input
                  id="rule-heading"
                  type="text"
                  value={clauseHeading}
                  onChange={(e) => setClauseHeading(e.target.value)}
                  placeholder="e.g. Same-day escalation for billing errors"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="rule-sla" hint="Optional">
                  Target response time (hours)
                </InputLabel>
                <input
                  id="rule-sla"
                  type="number"
                  min={1}
                  value={slaHours}
                  onChange={(e) => setSlaHours(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="rule-status">Initial status</InputLabel>
                <select
                  id="rule-status"
                  value={approvalStatus}
                  onChange={(e) => setApprovalStatus(e.target.value as PolicyApprovalStatus)}
                  className={INPUT_CLASS}
                >
                  <option value="approved">Active (apply immediately)</option>
                  <option value="draft">Draft (save for later)</option>
                </select>
              </div>
            </div>

            <div>
              <InputLabel htmlFor="rule-body">Rule guidance</InputLabel>
              <textarea
                id="rule-body"
                rows={3}
                value={clauseBody}
                onChange={(e) => setClauseBody(e.target.value)}
                placeholder="Explain clearly what teams should or should not do when this situation comes up..."
                className={INPUT_CLASS}
                required
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setShowAddForm(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" loading={busyAction === 'add_policy'}>
                Save business rule
              </Button>
            </div>
          </form>
        </Panel>
      )}

      {/* Live Rule Checks on Recent Conversations */}
      <Panel>
        <SectionHeader
          title="Recent Rule Checks Across Conversations"
          description="Shows which rules were evaluated, whether any conflicts came up, and if someone needs to review."
        />
        {recentRuleChecks.length === 0 ? (
          <div className="px-5 py-6 text-xs text-slate-500">
            Rule evaluation results will appear here once conversations are analysed.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Conversation</th>
                  <th className="py-3 px-4">Rules Evaluated</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-4">Review Needed</th>
                  <th className="py-3 px-4 text-right">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {recentRuleChecks.map((row) => (
                  <tr key={row.interactionId} className="hover:bg-slate-50/80">
                    <td className="py-3.5 px-4 align-top">
                      <p className="font-semibold text-slate-900">{row.customerName}</p>
                      <p className="font-mono text-[11px] text-slate-500">{row.externalId}</p>
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-sm">
                      {row.appliedRules.length > 0 ? (
                        <p className="text-slate-800">
                          {row.appliedRules.map((r) => r.title).join(', ')}
                        </p>
                      ) : (
                        <span className="text-slate-500">No matching active rule</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      {row.slaBreachedConfirmed ? (
                        <StatusText
                          tone="error"
                          label={`SLA breached${row.slaTargetHours ? ` (target ${row.slaTargetHours}h)` : ''}`}
                        />
                      ) : row.conflicts.length > 0 ? (
                        <StatusText
                          tone="error"
                          label={`${row.conflicts.length} rule conflict`}
                        />
                      ) : row.policyGap ? (
                        <StatusText tone="warn" label="Guideline missing" />
                      ) : (
                        <StatusText tone="ok" label="Followed" />
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <StatusText
                        tone={row.requiresReview ? 'warn' : 'neutral'}
                        label={row.slaBreachedConfirmed ? 'Yes — SLA breach' : row.requiresReview ? 'Yes — review needed' : 'No'}
                      />
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openConversation(row.interactionId)}
                      >
                        Inspect ({row.evidenceCount})
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Active & Saved Business Rules Library (Zero nested cards) */}
      <Panel>
        <SectionHeader
          title="Company Rules & Service Standards"
          description="Draft, expired or replaced rules are never applied automatically."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search rules..."
                  aria-label="Search business rules"
                  className="rounded-md border border-slate-300 bg-white pl-8 pr-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none w-44"
                />
              </div>
              <select
                aria-label="Filter rules by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as PolicyApprovalStatus | 'all')}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none"
              >
                <option value="all">All statuses</option>
                <option value="approved">Active</option>
                <option value="draft">Draft</option>
                <option value="expired">Expired</option>
                <option value="superseded">Replaced</option>
              </select>
            </div>
          }
        />

        {filteredRules.length === 0 ? (
          <EmptyState
            title="No matching business rules"
            description="Adjust your search or status filter to view saved guidelines."
          />
        ) : (
          <div className="divide-y divide-slate-200/80">
            {filteredRules.map((pol) => {
              const statusMeta = getRuleStatusMeta(pol.approvalStatus);
              return (
                <div key={pol.docId} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-sm font-semibold text-slate-900">{pol.title}</h3>
                        <StatusText tone={statusMeta.tone} label={statusMeta.label} />
                      </div>
                      <p className="text-xs text-slate-500">
                        {pol.department} · {formatLabel(pol.category)} · Priority level:{' '}
                        {formatLabel(pol.precedenceLevel)} · Effective{' '}
                        {formatDateOnly(pol.effectiveDate)}
                      </p>
                    </div>

                    {canManageRules && (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {pol.approvalStatus !== 'approved' && (
                          <Button
                            variant="primary"
                            size="sm"
                            loading={busyAction === `pol_${pol.docId}`}
                            onClick={() => void updatePolicyStatus(pol.docId, 'approved')}
                          >
                            Set active
                          </Button>
                        )}
                        {pol.approvalStatus === 'approved' && (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={busyAction === `pol_${pol.docId}`}
                            onClick={() => void updatePolicyStatus(pol.docId, 'draft')}
                          >
                            Move to draft
                          </Button>
                        )}
                        {pol.approvalStatus !== 'superseded' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={busyAction === `pol_${pol.docId}`}
                            onClick={() => void updatePolicyStatus(pol.docId, 'superseded')}
                          >
                            Archive
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Rule clauses rendered cleanly with simple indentation & hairlines (no nested cards) */}
                  <div className="-mx-5 -mb-5">
                    <CollapsibleSection
                      title={`View guideline details (${pol.sections.length} section${pol.sections.length === 1 ? '' : 's'})`}
                      summary={pol.sections[0]?.heading || 'Read full wording'}
                    >
                      <div className="divide-y divide-slate-100">
                        {pol.sections.map((sec) => (
                          <div key={sec.clauseId} className="py-2.5 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-800">{sec.heading}</p>
                              {sec.slaHours && (
                                <span className="font-mono text-[11px] text-blue-700 tabular-nums">
                                  Target: {sec.slaHours}h
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">{sec.body}</p>
                          </div>
                        ))}
                      </div>
                    </CollapsibleSection>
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
