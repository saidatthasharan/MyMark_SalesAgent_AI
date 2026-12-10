import React, { useEffect, useState } from 'react';
import { useCi } from '../../context/CiContext';
import {
  Button,
  formatLabel,
  formatShortDate,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
} from '../../components/ui/Primitives';

export function CiSettingsPage() {
  const { workspace, busyAction, updateTenantConfig } = useCi();
  const cfg = workspace?.tenantConfig;
  const actor = workspace?.actor;
  const auditLogs = workspace?.auditLogs || [];

  const [minCohortSize, setMinCohortSize] = useState(String(cfg?.minCohortSize ?? 5));
  const [retentionDays, setRetentionDays] = useState(String(cfg?.retentionDays ?? 180));

  useEffect(() => {
    if (cfg) {
      setMinCohortSize(String(cfg.minCohortSize));
      setRetentionDays(String(cfg.retentionDays));
    }
  }, [cfg]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateTenantConfig({
      minCohortSize: Number(minCohortSize),
      retentionDays: Number(retentionDays),
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <SectionHeader
            title="Tenant Isolation & Access Control"
            description="Active session identity, tenant boundary, and role-based permissions."
          />
          <div className="p-5 space-y-2.5 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Tenant ID</span>
              <span className="font-mono font-semibold text-slate-900">{cfg?.tenantId}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Workspace Name</span>
              <span className="font-medium text-slate-900">{cfg?.tenantName}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Authenticated Actor</span>
              <span className="font-mono text-slate-900">{actor?.email}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Assigned Role</span>
              <span className="font-mono font-semibold text-blue-700">
                {actor ? formatLabel(actor.role) : '—'}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-500">PII Redaction Before AI</span>
              <span className="font-semibold text-emerald-700">
                {cfg?.redactPiiBeforeLlm ? 'Enforced (Original Preserved)' : 'Disabled'}
              </span>
            </div>
          </div>
        </Panel>

        <Panel>
          <SectionHeader
            title="Governance & Customer Pulse Thresholds"
            description="Configure minimum cohort size for aggregate Customer Pulse trend percentages and evidence retention window."
          />
          <form onSubmit={(e) => void handleSave(e)} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <InputLabel htmlFor="set-cohort" hint="Default: 5 interactions">
                  Minimum Customer Pulse Cohort
                </InputLabel>
                <input
                  id="set-cohort"
                  type="number"
                  min={1}
                  max={100}
                  value={minCohortSize}
                  onChange={(e) => setMinCohortSize(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <InputLabel htmlFor="set-ret" hint="7–365 days">
                  Retention Period (Days)
                </InputLabel>
                <input
                  id="set-ret"
                  type="number"
                  min={7}
                  max={365}
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={busyAction === 'tenant_config'}
              >
                Save Governance Settings
              </Button>
            </div>
          </form>
        </Panel>
      </div>

      {/* Configured Department Routing Rules */}
      <Panel>
        <SectionHeader
          title="Configurable Department Routing Rules"
          description="Domain-agnostic taxonomy and routing configuration. No business domain is hardcoded."
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-5">Rule</th>
                <th className="py-3 px-4">Domain</th>
                <th className="py-3 px-4">Categories</th>
                <th className="py-3 px-4">Target Dept</th>
                <th className="py-3 px-5">SLA / Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(cfg?.routingRules || []).map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-5 font-medium text-slate-900">{r.name}</td>
                  <td className="py-3 px-4 text-slate-600">{r.domain}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                    {r.matchCategories.join(', ')}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">{r.targetDepartmentId}</td>
                  <td className="py-3 px-5 font-mono text-slate-600">
                    {r.slaHours}h · {r.priority.toUpperCase()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Append-Only Audit Trail */}
      <Panel>
        <SectionHeader
          title="Append-Only Tenant Audit Trail"
          description="Complete trace of ingestions, analyses, policy updates, approvals, executions, and blocks."
        />
        <div className="divide-y divide-slate-100 text-xs max-h-[420px] overflow-y-auto">
          {auditLogs.length === 0 ? (
            <p className="p-5 text-slate-500">No audit entries recorded yet.</p>
          ) : (
            auditLogs.slice(0, 40).map((log) => (
              <div
                key={log.logId}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900">{log.action}</span>
                    <span className="text-[11px] text-slate-500">
                      by {log.actorEmail} ({formatLabel(log.actorRole)})
                    </span>
                  </div>
                  <p className="text-slate-600">{log.detail}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 shrink-0">
                  {formatShortDate(log.createdAt)}
                </span>
              </div>
            ))
          )}
        </div>
      </Panel>
    </div>
  );
}
