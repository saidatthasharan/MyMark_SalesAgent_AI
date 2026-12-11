import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useMci } from '../../context/MciContext';
import {
  EmptyState,
  INPUT_CLASS,
  Panel,
  SectionHeader,
  StatusText,
  formatShortDate,
  statusToneForQualification,
} from '../../components/ui/Primitives';

export function SearchAuditPage() {
  const {
    workspace,
    navigateToAccount,
    navigateToInteraction,
    navigateToIssue,
    setActiveModule,
  } = useMci();

  const [query, setQuery] = useState('');
  const [entityFilter, setEntityFilter] = useState('ALL');

  const searchResults = useMemo(() => {
    if (!workspace) return null;
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return {
      accounts: workspace.accounts.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.industry.toLowerCase().includes(q) ||
          a.ownerName.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q)
      ),
      contacts: workspace.contacts.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
      ),
      interactions: workspace.interactions.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.rawContent.toLowerCase().includes(q) ||
          i.analysis.executiveSummary.toLowerCase().includes(q)
      ),
      issues: workspace.issues.filter(
        (i) =>
          i.id.toLowerCase().includes(q) ||
          i.title.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q)
      ),
      commitments: workspace.commitments.filter(
        (c) =>
          c.id.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.ownerName.toLowerCase().includes(q)
      ),
    };
  }, [workspace, query]);

  const filteredLogs = useMemo(() => {
    if (!workspace) return [];
    return workspace.auditLogs.filter(
      (log) => entityFilter === 'ALL' || log.entityType === entityFilter
    );
  }, [workspace, entityFilter]);

  if (!workspace) return null;
  const term = workspace.config.terminology;

  const totalMatches = searchResults
    ? searchResults.accounts.length +
      searchResults.contacts.length +
      searchResults.interactions.length +
      searchResults.issues.length +
      searchResults.commitments.length
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
          Global Search &amp; Audit Trail
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Search across all {term.accountPlural.toLowerCase()}, contacts, transcripts,{' '}
          {term.issuePlural.toLowerCase()}, and {term.commitmentPlural.toLowerCase()}, and inspect
          chronological governance logs.
        </p>
      </div>

      {/* Unified Search Box */}
      <Panel>
        <SectionHeader
          title="Unified Workspace Search"
          description="Instant lookup across every record and transcript passage"
        />
        <div className="p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Try searching 'SLA', 'HL7', 'invoice', 'Meridian', 'Northstar', or an owner name..."
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>

          {searchResults && (
            <div className="space-y-4">
              <p className="text-xs text-slate-500">
                Found <span className="font-semibold text-slate-900">{totalMatches}</span> matching
                record(s) for “{query}”.
              </p>

              {totalMatches === 0 ? (
                <EmptyState
                  title="No matching records"
                  description="Try another customer name, issue ID, keyword, or transcript phrase."
                />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {searchResults.accounts.length > 0 && (
                    <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                      <div className="px-3.5 py-2 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {term.accountPlural} ({searchResults.accounts.length})
                      </div>
                      {searchResults.accounts.slice(0, 5).map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => navigateToAccount(a.id)}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 text-xs cursor-pointer"
                        >
                          <div className="font-semibold text-slate-900">{a.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {a.industry} · {a.ownerName}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.interactions.length > 0 && (
                    <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                      <div className="px-3.5 py-2 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {term.interactionPlural} ({searchResults.interactions.length})
                      </div>
                      {searchResults.interactions.slice(0, 5).map((i) => (
                        <button
                          key={i.id}
                          type="button"
                          onClick={() => navigateToInteraction(i.id)}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 text-xs cursor-pointer"
                        >
                          <div className="font-semibold text-slate-900">{i.title}</div>
                          <div className="text-[11px] text-slate-500 line-clamp-1">
                            {i.analysis.executiveSummary}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.issues.length > 0 && (
                    <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                      <div className="px-3.5 py-2 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {term.issuePlural} ({searchResults.issues.length})
                      </div>
                      {searchResults.issues.slice(0, 5).map((iss) => (
                        <button
                          key={iss.id}
                          type="button"
                          onClick={() => navigateToIssue(iss.id)}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 text-xs flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-slate-500 mr-1.5">{iss.id}</span>
                            <span className="font-medium text-slate-900">{iss.title}</span>
                          </div>
                          <StatusText
                            tone={statusToneForQualification(iss.status)}
                            label={iss.status}
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.commitments.length > 0 && (
                    <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                      <div className="px-3.5 py-2 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {term.commitmentPlural} ({searchResults.commitments.length})
                      </div>
                      {searchResults.commitments.slice(0, 5).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setActiveModule('commitments')}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 text-xs cursor-pointer"
                        >
                          <div className="font-medium text-slate-900 line-clamp-1">
                            <span className="font-mono text-slate-500 mr-1.5">{c.id}</span>
                            {c.description}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {c.ownerName} · Due {c.dueDate} · {c.status}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.contacts.length > 0 && (
                    <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                      <div className="px-3.5 py-2 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Contacts ({searchResults.contacts.length})
                      </div>
                      {searchResults.contacts.slice(0, 5).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => navigateToAccount(c.accountId)}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 text-xs cursor-pointer"
                        >
                          <div className="font-semibold text-slate-900">{c.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {c.title} · {c.email}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Panel>

      {/* Audit Trail Table */}
      <Panel className="overflow-hidden">
        <SectionHeader
          title="Governance Audit Trail"
          description="Immutable operational log of analyses, human approvals, status updates, and configuration changes"
          action={
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className={`${INPUT_CLASS} w-auto text-xs py-1.5`}
            >
              <option value="ALL">All Entities</option>
              <option value="Account">Account</option>
              <option value="Interaction">Interaction</option>
              <option value="Issue">Issue</option>
              <option value="Commitment">Commitment</option>
              <option value="Configuration">Configuration</option>
              <option value="Workspace">Workspace</option>
            </select>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Actor</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Entity</th>
                <th className="py-2.5 px-4">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatShortDate(log.timestamp)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-900">{log.actorName}</div>
                    <div className="text-[11px] text-slate-500">{log.actorRole}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                    {log.entityType}{' '}
                    <span className="font-mono text-[11px] text-slate-400">{log.entityId}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
