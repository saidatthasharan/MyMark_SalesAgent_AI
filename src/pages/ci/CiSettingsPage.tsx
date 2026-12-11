import React, { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import { CiRole, IndustryPresetId, SupportedCiLanguage } from '../../types/ci';
import {
  Banner,
  Button,
  formatLabel,
  formatShortDate,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

export function CiSettingsPage() {
  const {
    workspace,
    activeRole,
    setActiveRole,
    activeTenantId,
    setActiveTenantId,
    busyAction,
    updateTenantConfig,
    resetWorkspace,
  } = useCi();

  const cfg = workspace?.tenantConfig;
  const presets = workspace?.availableIndustryPresets || [];
  const auditLogs = workspace?.auditLogs || [];

  const [orgName, setOrgName] = useState(cfg?.organizationName || '');
  const [industryPresetId, setIndustryPresetId] = useState<IndustryPresetId>(
    cfg?.industryPresetId || 'enterprise_saas'
  );
  const [industryDomain, setIndustryDomain] = useState(cfg?.industryDomain || '');
  const [reportingLang, setReportingLang] = useState<SupportedCiLanguage>(
    cfg?.reportingLanguage || 'en'
  );
  const [minCohortSize, setMinCohortSize] = useState(String(cfg?.minCohortSize ?? 5));
  const [retentionDays, setRetentionDays] = useState(String(cfg?.retentionDays ?? 365));
  const [customerLabel, setCustomerLabel] = useState(cfg?.terminology.customerLabel || 'Account');
  const [interactionLabel, setInteractionLabel] = useState(
    cfg?.terminology.interactionLabel || 'Customer Interaction'
  );
  const [requireCrmApproval, setRequireCrmApproval] = useState(
    cfg?.workflowSettings.requireApprovalForCrmPublication ?? true
  );
  const [requireRiqApproval, setRequireRiqApproval] = useState(
    cfg?.workflowSettings.requireApprovalForResolveIqHandoff ?? true
  );

  useEffect(() => {
    if (!cfg) return;
    setOrgName(cfg.organizationName);
    setIndustryPresetId(cfg.industryPresetId);
    setIndustryDomain(cfg.industryDomain);
    setReportingLang(cfg.reportingLanguage);
    setMinCohortSize(String(cfg.minCohortSize));
    setRetentionDays(String(cfg.retentionDays));
    setCustomerLabel(cfg.terminology.customerLabel);
    setInteractionLabel(cfg.terminology.interactionLabel);
    setRequireCrmApproval(cfg.workflowSettings.requireApprovalForCrmPublication);
    setRequireRiqApproval(cfg.workflowSettings.requireApprovalForResolveIqHandoff);
  }, [cfg]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateTenantConfig({
      organizationName: orgName,
      industryPresetId,
      industryDomain,
      reportingLanguage: reportingLang,
      minCohortSize: Number(minCohortSize) || 5,
      retentionDays: Number(retentionDays) || 365,
      terminology: {
        customerLabel,
        interactionLabel,
        findingLabel: cfg?.terminology.findingLabel || 'Evidence-Backed Finding',
        handoffLabel: cfg?.terminology.handoffLabel || 'Downstream Handoff',
      },
      workflowSettings: {
        requireApprovalForCrmPublication: requireCrmApproval,
        requireApprovalForResolveIqHandoff: requireRiqApproval,
        flagUnknownCategoryForHumanReview: true,
        strictVerifiedIdCorrelation: true,
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Storage Abstraction & Production Persistence Disclosure */}
      {workspace?.storageStatus && (
        <Banner
          tone="warn"
          title="Persistence Status (In-Memory Sandbox Repository)"
          message={workspace.storageStatus.disclosure}
        />
      )}

      {/* Organization & Domain-Agnostic Configuration */}
      <Panel>
        <SectionHeader
          title="Organization & Industry Blueprint Configuration"
          description="Configure industry taxonomy, terminology, classification/routing defaults, reporting language, governance thresholds, and retention policy."
          action={
            <Button
              variant="danger"
              size="sm"
              loading={busyAction === 'reset'}
              onClick={() => void resetWorkspace()}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Sandbox Workspace
            </Button>
          }
        />
        <form onSubmit={(e) => void handleSave(e)} className="p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <InputLabel htmlFor="cfg-org">Organization Name</InputLabel>
              <input
                id="cfg-org"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <InputLabel htmlFor="cfg-preset">Active Industry Blueprint (8 Supported)</InputLabel>
              <select
                id="cfg-preset"
                value={industryPresetId}
                onChange={(e) => {
                  const next = e.target.value as IndustryPresetId;
                  setIndustryPresetId(next);
                  const found = presets.find((p) => p.presetId === next);
                  if (found) setIndustryDomain(found.label);
                }}
                className={INPUT_CLASS}
              >
                {presets.map((p) => (
                  <option key={p.presetId} value={p.presetId}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <InputLabel htmlFor="cfg-domain">Custom Domain Label</InputLabel>
              <input
                id="cfg-domain"
                value={industryDomain}
                onChange={(e) => setIndustryDomain(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <InputLabel htmlFor="cfg-lang">Reporting Language</InputLabel>
              <select
                id="cfg-lang"
                value={reportingLang}
                onChange={(e) => setReportingLang(e.target.value as SupportedCiLanguage)}
                className={INPUT_CLASS}
              >
                <option value="en">English (EN)</option>
                <option value="hi">Hindi (HI)</option>
                <option value="te">Telugu (TE)</option>
                <option value="ta">Tamil (TA)</option>
                <option value="kn">Kannada (KN)</option>
                <option value="ml">Malayalam (ML)</option>
              </select>
            </div>
            <div>
              <InputLabel htmlFor="cfg-cust-lbl">Customer Terminology</InputLabel>
              <input
                id="cfg-cust-lbl"
                value={customerLabel}
                onChange={(e) => setCustomerLabel(e.target.value)}
                placeholder="Account / Patient / Shipper"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <InputLabel htmlFor="cfg-cohort">Min Cohort Threshold</InputLabel>
              <input
                id="cfg-cohort"
                type="number"
                min={2}
                max={100}
                value={minCohortSize}
                onChange={(e) => setMinCohortSize(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <InputLabel htmlFor="cfg-ret">Retention Window (Days)</InputLabel>
              <input
                id="cfg-ret"
                type="number"
                min={30}
                max={2555}
                value={retentionDays}
                onChange={(e) => setRetentionDays(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Governance Workflow Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
            <label className="flex items-center gap-2.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requireCrmApproval}
                onChange={(e) => setRequireCrmApproval(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Require human approval before publishing activities to MyMark CRM</span>
            </label>
            <label className="flex items-center gap-2.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={requireRiqApproval}
                onChange={(e) => setRequireRiqApproval(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Require human approval before handing off issues to MyMark ResolveIQ</span>
            </label>
          </div>

          {/* Configured Categories & Routing Preview */}
          {cfg && (
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-slate-900 mb-1.5">
                  Active Interaction Categories ({cfg.interactionCategories.length})
                </p>
                <p className="text-slate-600 leading-relaxed">
                  {cfg.interactionCategories.map(formatLabel).join(' · ')}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900 mb-1.5">
                  Policy Precedence Order
                </p>
                <p className="text-slate-600 font-mono text-[11px] leading-relaxed">
                  {cfg.policyPrecedenceOrder.map(formatLabel).join(' > ')}
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={busyAction === 'tenant_cfg'}>
              <Save className="w-3.5 h-3.5" />
              Save Organization Configuration
            </Button>
          </div>
        </form>
      </Panel>

      {/* RBAC & Multi-Tenant Isolation Tester */}
      <Panel>
        <SectionHeader
          title="Role Permissions & Tenant Isolation Controls"
          description="Verify server-side RBAC enforcement and strict tenant data isolation."
        />
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <InputLabel htmlFor="cfg-role">Active Session Role</InputLabel>
            <select
              id="cfg-role"
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as CiRole)}
              className={INPUT_CLASS}
            >
              <option value="tenant_admin">Tenant Admin (Full Config, Policies &amp; Approvals)</option>
              <option value="ops_manager">Ops Manager (Ingest, Analyse &amp; Approvals)</option>
              <option value="approver">Approver (Tier 3 Approvals &amp; Reviews)</option>
              <option value="analyst">Analyst (Ingest &amp; Analyse — Cannot Approve Tier 3)</option>
              <option value="reviewer">Reviewer (Review &amp; Analyse Only)</option>
              <option value="auditor">Auditor (Read-Only + Audit Trail)</option>
            </select>
          </div>
          <div>
            <InputLabel htmlFor="cfg-tenant">Tenant Workspace Scope</InputLabel>
            <select
              id="cfg-tenant"
              value={activeTenantId}
              onChange={(e) => setActiveTenantId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="tenant_mymark_sandbox">
                tenant_mymark_sandbox (Authorized Sandbox Tenant)
              </option>
              <option value="tenant_isolated_enterprise">
                tenant_isolated_enterprise (Requires Verified Firebase Membership)
              </option>
            </select>
          </div>
        </div>
      </Panel>

      {/* Immutable Audit Trail */}
      <Panel>
        <SectionHeader
          title="Immutable Append-Only Audit Trail"
          description="Every ingestion, analysis, policy change, approval decision, handoff delivery, and configuration update is logged with actor, role, and outcome."
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-medium bg-slate-50/50">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Actor &amp; Role</th>
                <th className="py-2.5 px-4">Action &amp; Resource</th>
                <th className="py-2.5 px-4">Outcome</th>
                <th className="py-2.5 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.slice(0, 40).map((entry) => (
                  <tr key={entry.auditId}>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                      {formatShortDate(entry.timestamp)}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-slate-900">{entry.actorEmail}</p>
                      <p className="text-[11px] text-slate-500">{formatLabel(entry.actorRole)}</p>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-800">
                      <p>{entry.action}</p>
                      <p className="text-slate-400">
                        {entry.resourceType}:{entry.resourceId}
                      </p>
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusText
                        tone={
                          entry.outcome === 'success'
                            ? 'ok'
                            : entry.outcome === 'duplicate_ignored'
                              ? 'warn'
                              : 'error'
                        }
                        label={formatLabel(entry.outcome)}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 leading-relaxed max-w-md">
                      {entry.details}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
