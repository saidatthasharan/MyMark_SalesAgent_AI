import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Search } from 'lucide-react';
import { useMci } from '../../context/MciContext';
import { IssueSeverity, IssueWorkflowStatus, UrgencyLevel } from '../../types/mci';
import {
  Button,
  EmptyState,
  INPUT_CLASS,
  InputLabel,
  Modal,
  Panel,
  SectionHeader,
  StatusText,
  UrgencyText,
  formatDateOnly,
  formatShortDate,
  statusToneForQualification,
} from '../../components/ui/Primitives';

const WORKFLOW_STATUSES: IssueWorkflowStatus[] = [
  'New',
  'Acknowledged',
  'In Progress',
  'Pending Customer',
  'Escalated',
  'Resolved',
  'Closed',
];

export function IssuesPage() {
  const {
    workspace,
    selectedIssueId,
    setSelectedIssueId,
    navigateToAccount,
    navigateToInteraction,
    createIssue,
    updateIssue,
    busy,
  } = useMci();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('OPEN');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [accountFilter, setAccountFilter] = useState('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newAccId, setNewAccId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newSeverity, setNewSeverity] = useState<IssueSeverity>('High');
  const [newOwnerId, setNewOwnerId] = useState('');
  const [newTargetDate, setNewTargetDate] = useState(
    new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );

  // Detail update state
  const [editStatus, setEditStatus] = useState<IssueWorkflowStatus>('New');
  const [editOwnerId, setEditOwnerId] = useState('');
  const [editRootCause, setEditRootCause] = useState('');
  const [editResolutionNotes, setEditResolutionNotes] = useState('');
  const [timelineNote, setTimelineNote] = useState('');

  const today = new Date().toISOString().slice(0, 10);

  const filteredIssues = useMemo(() => {
    if (!workspace) return [];
    const q = search.trim().toLowerCase();
    return workspace.issues.filter((iss) => {
      const isOpen = iss.status !== 'Resolved' && iss.status !== 'Closed';
      if (statusFilter === 'OPEN' && !isOpen) return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'OPEN' && iss.status !== statusFilter)
        return false;
      if (severityFilter !== 'ALL' && iss.severity !== severityFilter) return false;
      if (accountFilter !== 'ALL' && iss.accountId !== accountFilter) return false;
      if (overdueOnly && (!isOpen || iss.targetResolutionDate >= today)) return false;
      if (q) {
        const acc = workspace.accounts.find((a) => a.id === iss.accountId);
        const hay = `${iss.id} ${iss.title} ${iss.description} ${iss.category} ${iss.ownerName} ${acc?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workspace, search, statusFilter, severityFilter, accountFilter, overdueOnly, today]);

  const activeIssue = useMemo(() => {
    if (!workspace) return null;
    if (selectedIssueId) {
      const found = workspace.issues.find((i) => i.id === selectedIssueId);
      if (found) return found;
    }
    return filteredIssues[0] ?? workspace.issues[0] ?? null;
  }, [workspace, selectedIssueId, filteredIssues]);

  useEffect(() => {
    if (!activeIssue) return;
    setEditStatus(activeIssue.status);
    setEditOwnerId(activeIssue.ownerId);
    setEditRootCause(activeIssue.rootCause);
    setEditResolutionNotes(activeIssue.resolutionNotes);
    setTimelineNote('');
  }, [activeIssue]);

  if (!workspace) return null;
  const term = workspace.config.terminology;

  const openCreateModal = () => {
    setNewAccId(workspace.accounts[0]?.id || '');
    setNewTitle('');
    setNewDesc('');
    setNewCat(workspace.config.issueCategories[0] || 'Technical Integration');
    setNewSeverity('High');
    setNewOwnerId(workspace.users[0]?.id || '');
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = await createIssue({
      accountId: newAccId,
      title: newTitle,
      description: newDesc,
      category: newCat,
      priority: newSeverity as UrgencyLevel,
      severity: newSeverity,
      ownerId: newOwnerId,
      targetResolutionDate: newTargetDate,
    });
    if (id) {
      setCreateOpen(false);
      setSelectedIssueId(id);
    }
  };

  const handleUpdateIssue = async (overrideStatus?: IssueWorkflowStatus) => {
    if (!activeIssue) return;
    await updateIssue(activeIssue.id, {
      status: overrideStatus ?? editStatus,
      ownerId: editOwnerId,
      rootCause: editRootCause,
      resolutionNotes: editResolutionNotes,
      timelineNote: timelineNote.trim() || undefined,
    });
    setTimelineNote('');
  };

  const activeAccount = activeIssue
    ? workspace.accounts.find((a) => a.id === activeIssue.accountId) ?? null
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            {term.issueSingular} &amp; Escalation Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track root causes, escalate blockers, and resolve customer issues. Every resolution
            recalculates account health immediately.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <Plus className="w-3.5 h-3.5" />
          Log {term.issueSingular}
        </Button>
      </div>

      {/* Filters */}
      <Panel className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${term.issuePlural.toLowerCase()}, ID, owner...`}
              className={`${INPUT_CLASS} pl-8 text-xs`}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs`}
          >
            <option value="OPEN">All Open</option>
            <option value="ALL">All Statuses</option>
            {WORKFLOW_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs`}
          >
            <option value="ALL">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs`}
          >
            <option value="ALL">All {term.accountPlural}</option>
            {workspace.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => setOverdueOnly(e.target.checked)}
            />
            Overdue SLA only
          </label>
        </div>
      </Panel>

      {/* Split Table + Detail Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <Panel className="xl:col-span-7 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">{term.issueSingular}</th>
                  <th className="py-2.5 px-4">{term.accountSingular}</th>
                  <th className="py-2.5 px-4">Severity</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Target Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredIssues.map((iss) => {
                  const acc = workspace.accounts.find((a) => a.id === iss.accountId);
                  const isOverdue =
                    iss.status !== 'Resolved' &&
                    iss.status !== 'Closed' &&
                    iss.targetResolutionDate < today;
                  const isSelected = activeIssue?.id === iss.id;
                  return (
                    <tr
                      key={iss.id}
                      onClick={() => setSelectedIssueId(iss.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono text-[11px] text-slate-500">{iss.id}</div>
                        <div className="font-medium text-slate-900 line-clamp-1">{iss.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {iss.category} · {iss.ownerName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{acc?.name}</td>
                      <td className="py-3 px-4">
                        <UrgencyText level={iss.severity} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusText tone={statusToneForQualification(iss.status)} label={iss.status} />
                      </td>
                      <td
                        className={`py-3 px-4 font-mono tabular-nums whitespace-nowrap ${
                          isOverdue ? 'text-red-700 font-semibold' : 'text-slate-600'
                        }`}
                      >
                        {formatDateOnly(iss.targetResolutionDate)}
                        {isOverdue && <span className="block text-[10px]">Overdue</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredIssues.length === 0 && (
            <EmptyState
              title={`No matching ${term.issuePlural.toLowerCase()}`}
              description="Try widening status or severity filters."
            />
          )}
        </Panel>

        {/* Issue Resolution Workspace */}
        <Panel className="xl:col-span-5">
          {!activeIssue ? (
            <EmptyState title="Select an issue" description="Click any row to inspect or update." />
          ) : (
            <>
              <div className="px-5 py-4 border-b border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-500">{activeIssue.id}</span>
                  <StatusText
                    tone={statusToneForQualification(activeIssue.status)}
                    label={activeIssue.status}
                  />
                </div>
                <h2 className="text-sm font-semibold text-slate-900 leading-snug">
                  {activeIssue.title}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {activeAccount && (
                    <button
                      type="button"
                      onClick={() => navigateToAccount(activeAccount.id)}
                      className="text-blue-700 font-medium hover:underline cursor-pointer"
                    >
                      {activeAccount.name}
                    </button>
                  )}
                  <span>·</span>
                  <span>{activeIssue.category}</span>
                  <span>·</span>
                  <UrgencyText level={activeIssue.severity} />
                </div>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-xs text-slate-700 leading-relaxed">{activeIssue.description}</p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <InputLabel htmlFor="iss-status">Workflow Status</InputLabel>
                    <select
                      id="iss-status"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as IssueWorkflowStatus)}
                      className={`${INPUT_CLASS} text-xs py-1.5`}
                    >
                      {WORKFLOW_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <InputLabel htmlFor="iss-owner">Assigned Owner</InputLabel>
                    <select
                      id="iss-owner"
                      value={editOwnerId}
                      onChange={(e) => setEditOwnerId(e.target.value)}
                      className={`${INPUT_CLASS} text-xs py-1.5`}
                    >
                      {workspace.users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <InputLabel htmlFor="iss-root">Root Cause Analysis</InputLabel>
                  <textarea
                    id="iss-root"
                    rows={2}
                    value={editRootCause}
                    onChange={(e) => setEditRootCause(e.target.value)}
                    className={`${INPUT_CLASS} text-xs`}
                  />
                </div>

                <div>
                  <InputLabel htmlFor="iss-res">Resolution Notes</InputLabel>
                  <textarea
                    id="iss-res"
                    rows={2}
                    value={editResolutionNotes}
                    onChange={(e) => setEditResolutionNotes(e.target.value)}
                    placeholder="Document fix verification, customer sign-off, or SLA credits..."
                    className={`${INPUT_CLASS} text-xs`}
                  />
                </div>

                <div>
                  <InputLabel htmlFor="iss-note">Add Timeline Update (Optional)</InputLabel>
                  <input
                    id="iss-note"
                    type="text"
                    value={timelineNote}
                    onChange={(e) => setTimelineNote(e.target.value)}
                    placeholder="e.g., Deployed v2.4 patch to staging and validated with customer..."
                    className={`${INPUT_CLASS} text-xs`}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    {activeIssue.status !== 'Escalated' &&
                      activeIssue.status !== 'Resolved' &&
                      activeIssue.status !== 'Closed' && (
                        <Button
                          variant="danger"
                          size="sm"
                          loading={busy}
                          onClick={() => handleUpdateIssue('Escalated')}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Escalate
                        </Button>
                      )}
                    {activeIssue.status !== 'Resolved' && activeIssue.status !== 'Closed' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={busy}
                        onClick={() => handleUpdateIssue('Resolved')}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        Mark Resolved
                      </Button>
                    )}
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={busy}
                    onClick={() => handleUpdateIssue()}
                  >
                    Save Update
                  </Button>
                </div>

                {/* Linked Interactions */}
                {activeIssue.linkedInteractionIds.length > 0 && (
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Linked {term.interactionPlural}
                    </p>
                    <div className="space-y-1">
                      {activeIssue.linkedInteractionIds.map((id) => {
                        const inter = workspace.interactions.find((i) => i.id === id);
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => navigateToInteraction(id)}
                            className="block text-xs text-blue-700 hover:underline text-left cursor-pointer"
                          >
                            {inter ? `${inter.title} (${formatShortDate(inter.occurredAt)})` : id}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Timeline */}
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Resolution Timeline
                  </p>
                  <div className="space-y-2.5 max-h-[180px] overflow-y-auto">
                    {[...activeIssue.timeline].reverse().map((ev) => (
                      <div key={ev.id} className="text-xs border-l-2 border-slate-200 pl-3">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">{ev.actor}</span>
                          <span className="font-mono">{formatShortDate(ev.timestamp)}</span>
                        </div>
                        <p className="text-slate-700 mt-0.5">{ev.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </Panel>
      </div>

      {/* Create Issue Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={`Log Customer ${term.issueSingular}`}
        description="New issues immediately link to the account and update portfolio health."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <InputLabel htmlFor="new-iss-acc">{term.accountSingular}</InputLabel>
              <select
                id="new-iss-acc"
                value={newAccId}
                onChange={(e) => setNewAccId(e.target.value)}
                className={INPUT_CLASS}
              >
                {workspace.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <InputLabel htmlFor="new-iss-cat">Category</InputLabel>
              <select
                id="new-iss-cat"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                className={INPUT_CLASS}
              >
                {workspace.config.issueCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <InputLabel htmlFor="new-iss-title">Title</InputLabel>
            <input
              id="new-iss-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
              className={INPUT_CLASS}
              placeholder="Concise summary of the customer issue..."
            />
          </div>

          <div>
            <InputLabel htmlFor="new-iss-desc">Description &amp; Impact</InputLabel>
            <textarea
              id="new-iss-desc"
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <InputLabel htmlFor="new-iss-sev">Severity</InputLabel>
              <select
                id="new-iss-sev"
                value={newSeverity}
                onChange={(e) => setNewSeverity(e.target.value as IssueSeverity)}
                className={INPUT_CLASS}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <InputLabel htmlFor="new-iss-owner">Owner</InputLabel>
              <select
                id="new-iss-owner"
                value={newOwnerId}
                onChange={(e) => setNewOwnerId(e.target.value)}
                className={INPUT_CLASS}
              >
                {workspace.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <InputLabel htmlFor="new-iss-due">Target Resolution</InputLabel>
              <input
                id="new-iss-due"
                type="date"
                value={newTargetDate}
                onChange={(e) => setNewTargetDate(e.target.value)}
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={busy}>
              Create {term.issueSingular}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
