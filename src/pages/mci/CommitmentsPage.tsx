import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Search } from 'lucide-react';
import { useMci } from '../../context/MciContext';
import { CommitmentStatus, UrgencyLevel } from '../../types/mci';
import {
  Button,
  EmptyState,
  INPUT_CLASS,
  InputLabel,
  MetricTile,
  Modal,
  Panel,
  StatusText,
  UrgencyText,
  formatDateOnly,
  statusToneForQualification,
} from '../../components/ui/Primitives';

export function CommitmentsPage() {
  const {
    workspace,
    navigateToAccount,
    navigateToInteraction,
    createCommitment,
    updateCommitment,
    busy,
  } = useMci();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [partyFilter, setPartyFilter] = useState('ALL');
  const [accountFilter, setAccountFilter] = useState('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [accId, setAccId] = useState('');
  const [description, setDescription] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerParty, setOwnerParty] = useState<'Internal Team' | 'Customer'>('Internal Team');
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [priority, setPriority] = useState<UrgencyLevel>('High');
  const [evidence, setEvidence] = useState('');

  const filtered = useMemo(() => {
    if (!workspace) return [];
    const q = search.trim().toLowerCase();
    return workspace.commitments.filter((c) => {
      if (statusFilter === 'ACTIVE' && (c.status === 'Completed' || c.status === 'Cancelled'))
        return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'ACTIVE' && c.status !== statusFilter)
        return false;
      if (partyFilter !== 'ALL' && c.ownerParty !== partyFilter) return false;
      if (accountFilter !== 'ALL' && c.accountId !== accountFilter) return false;
      if (q) {
        const acc = workspace.accounts.find((a) => a.id === c.accountId);
        const hay = `${c.id} ${c.description} ${c.ownerName} ${c.evidence} ${acc?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workspace, search, statusFilter, partyFilter, accountFilter]);

  if (!workspace) return null;
  const term = workspace.config.terminology;

  const overdueCount = workspace.commitments.filter((c) => c.status === 'Overdue').length;
  const openCount = workspace.commitments.filter(
    (c) => c.status === 'Open' || c.status === 'In Progress'
  ).length;
  const completedCount = workspace.commitments.filter((c) => c.status === 'Completed').length;
  const completionRate =
    workspace.commitments.length > 0
      ? Math.round((completedCount / workspace.commitments.length) * 100)
      : 0;

  const openModal = () => {
    setAccId(workspace.accounts[0]?.id || '');
    setDescription('');
    setOwnerName(workspace.users[0]?.name || '');
    setOwnerParty('Internal Team');
    setPriority('High');
    setEvidence('');
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = await createCommitment({
      accountId: accId,
      description,
      ownerName,
      ownerParty,
      dueDate,
      priority,
      evidence,
    });
    if (id) setCreateOpen(false);
  };

  const handleQuickStatus = async (id: string, status: CommitmentStatus) => {
    await updateCommitment(id, {
      status,
      completionNotes:
        status === 'Completed'
          ? `Verified completed on ${new Date().toISOString().slice(0, 10)}.`
          : undefined,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            {term.commitmentSingular} &amp; Follow-Up Tracker
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Govern promises made during customer interactions. Completing overdue commitments
            directly improves account health scores.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openModal}>
          <Plus className="w-3.5 h-3.5" />
          Add {term.commitmentSingular}
        </Button>
      </div>

      {/* Overdue & Accountability KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label={`Overdue ${term.commitmentPlural}`}
          value={overdueCount}
          tone={overdueCount > 0 ? 'error' : 'ok'}
          subtext="Past promised due date"
          onClick={() => setStatusFilter('Overdue')}
        />
        <MetricTile
          label="Active / On-Track"
          value={openCount}
          tone="accent"
          subtext="Open or in progress"
          onClick={() => setStatusFilter('ACTIVE')}
        />
        <MetricTile
          label="Completed"
          value={completedCount}
          tone="ok"
          subtext="Verified delivered"
          onClick={() => setStatusFilter('Completed')}
        />
        <MetricTile
          label="Fulfillment Rate"
          value={`${completionRate}%`}
          subtext={`Across ${workspace.commitments.length} total tracked`}
        />
      </div>

      {/* Filters */}
      <Panel className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${term.commitmentPlural.toLowerCase()}, owner, evidence...`}
              className={`${INPUT_CLASS} pl-8 text-xs`}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs`}
          >
            <option value="ACTIVE">All Active (incl. Overdue)</option>
            <option value="Overdue">Overdue Only</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="ALL">All Statuses</option>
          </select>
          <select
            value={partyFilter}
            onChange={(e) => setPartyFilter(e.target.value)}
            className={`${INPUT_CLASS} text-xs`}
          >
            <option value="ALL">Internal &amp; Customer</option>
            <option value="Internal Team">Internal Team Commitments</option>
            <option value="Customer">Customer Commitments</option>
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
        </div>
      </Panel>

      {/* Commitments Table */}
      <Panel className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-4">{term.commitmentSingular} &amp; Evidence</th>
                <th className="py-2.5 px-4">{term.accountSingular}</th>
                <th className="py-2.5 px-4">Owner</th>
                <th className="py-2.5 px-4">Due Date</th>
                <th className="py-2.5 px-4">Priority</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((c) => {
                const acc = workspace.accounts.find((a) => a.id === c.accountId);
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 max-w-md">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400">{c.id}</span>
                        <span className="font-medium text-slate-900">{c.description}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                        Evidence: {c.evidence}
                      </p>
                      {c.sourceInteractionId && (
                        <button
                          type="button"
                          onClick={() => navigateToInteraction(c.sourceInteractionId!)}
                          className="text-[11px] text-blue-700 hover:underline mt-0.5 cursor-pointer"
                        >
                          View source interaction →
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {acc && (
                        <button
                          type="button"
                          onClick={() => navigateToAccount(acc.id)}
                          className="text-slate-800 font-medium hover:text-blue-700 cursor-pointer"
                        >
                          {acc.name}
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-slate-800">{c.ownerName}</div>
                      <div className="text-[11px] text-slate-500">{c.ownerParty}</div>
                    </td>
                    <td
                      className={`py-3 px-4 font-mono tabular-nums whitespace-nowrap ${
                        c.status === 'Overdue' ? 'text-red-700 font-semibold' : 'text-slate-600'
                      }`}
                    >
                      {formatDateOnly(c.dueDate)}
                    </td>
                    <td className="py-3 px-4">
                      <UrgencyText level={c.priority} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusText tone={statusToneForQualification(c.status)} label={c.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {c.status !== 'Completed' && c.status !== 'Cancelled' ? (
                        <div className="inline-flex items-center gap-1.5">
                          {c.status === 'Open' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => handleQuickStatus(c.id, 'In Progress')}
                            >
                              Start
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => handleQuickStatus(c.id, 'Completed')}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                            Complete
                          </Button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {c.completionNotes ? 'Verified' : 'Closed'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <EmptyState
            title={`No matching ${term.commitmentPlural.toLowerCase()}`}
            description="Change status filters or add a new commitment."
          />
        )}
      </Panel>

      {/* Create Commitment Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={`Add ${term.commitmentSingular}`}
        description="Track an internal team promise or customer milestone with accountable ownership."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <InputLabel htmlFor="cmt-acc">{term.accountSingular}</InputLabel>
              <select
                id="cmt-acc"
                value={accId}
                onChange={(e) => setAccId(e.target.value)}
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
              <InputLabel htmlFor="cmt-party">Responsible Party</InputLabel>
              <select
                id="cmt-party"
                value={ownerParty}
                onChange={(e) => setOwnerParty(e.target.value as 'Internal Team' | 'Customer')}
                className={INPUT_CLASS}
              >
                <option value="Internal Team">Internal Team</option>
                <option value="Customer">Customer</option>
              </select>
            </div>
          </div>

          <div>
            <InputLabel htmlFor="cmt-desc">Commitment Description</InputLabel>
            <textarea
              id="cmt-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className={INPUT_CLASS}
              placeholder="e.g., Deliver revised SLA credit addendum to procurement team..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <InputLabel htmlFor="cmt-owner">Owner Name</InputLabel>
              <input
                id="cmt-owner"
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <InputLabel htmlFor="cmt-due">Due Date</InputLabel>
              <input
                id="cmt-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <InputLabel htmlFor="cmt-prio">Priority</InputLabel>
              <select
                id="cmt-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as UrgencyLevel)}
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
            <InputLabel htmlFor="cmt-ev">Supporting Evidence / Quote</InputLabel>
            <input
              id="cmt-ev"
              type="text"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              placeholder="Optional quote or meeting reference..."
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={busy}>
              Save {term.commitmentSingular}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
