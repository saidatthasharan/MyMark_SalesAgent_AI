import React, { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useMci } from '../../context/MciContext';
import {
  HealthScoreWeights,
  IndustryName,
  OrganizationConfig,
  TerminologyConfig,
} from '../../types/mci';
import {
  Button,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
} from '../../components/ui/Primitives';

const INDUSTRY_PRESETS: Record<
  IndustryName,
  {
    terminology: TerminologyConfig;
    issueCategories: string[];
    interactionCategories: string[];
  }
> = {
  'Enterprise SaaS': {
    terminology: {
      accountSingular: 'Account',
      accountPlural: 'Accounts',
      issueSingular: 'Issue',
      issuePlural: 'Issues',
      commitmentSingular: 'Commitment',
      commitmentPlural: 'Commitments',
      interactionSingular: 'Interaction',
      interactionPlural: 'Interactions',
    },
    issueCategories: [
      'Technical Integration',
      'SLA & Performance',
      'Commercial & Billing',
      'Compliance & Security',
      'Onboarding & Enablement',
      'Product Defect',
    ],
    interactionCategories: [
      'Executive Business Review',
      'Escalation Review',
      'Technical Support',
      'Renewal & Commercial',
      'Implementation Check-In',
      'Customer Feedback',
    ],
  },
  'Healthcare & HealthTech': {
    terminology: {
      accountSingular: 'Health System',
      accountPlural: 'Health Systems',
      issueSingular: 'Clinical Case',
      issuePlural: 'Clinical Cases',
      commitmentSingular: 'Action Item',
      commitmentPlural: 'Action Items',
      interactionSingular: 'Encounter Note',
      interactionPlural: 'Encounter Notes',
    },
    issueCategories: [
      'EHR & HL7 Integration',
      'HIPAA & Security Audit',
      'Clinical Workflow Latency',
      'Billing & Claims Sync',
      'Clinician Enablement',
      'System Availability',
    ],
    interactionCategories: [
      'Clinical Steering Committee',
      'EHR Integration Review',
      'Escalation Briefing',
      'Compliance Audit Prep',
      'Go-Live Readiness',
    ],
  },
  'Manufacturing & Industrial Tech': {
    terminology: {
      accountSingular: 'Plant Account',
      accountPlural: 'Plant Accounts',
      issueSingular: 'Service Case',
      issuePlural: 'Service Cases',
      commitmentSingular: 'Deliverable',
      commitmentPlural: 'Deliverables',
      interactionSingular: 'Field Briefing',
      interactionPlural: 'Field Briefings',
    },
    issueCategories: [
      'ERP & MES Integration',
      'Warranty & Spare Parts',
      'Telemetry & IoT Sync',
      'Plant Downtime Risk',
      'Supply Allocation',
      'Quality & Compliance',
    ],
    interactionCategories: [
      'Plant Operations Review',
      'Field Engineering Sync',
      'Executive Escalation',
      'Multi-Site Rollout',
      'Commercial Renewal',
    ],
  },
  'Banking & Financial Services': {
    terminology: {
      accountSingular: 'Institution',
      accountPlural: 'Institutions',
      issueSingular: 'Risk Case',
      issuePlural: 'Risk Cases',
      commitmentSingular: 'Governance Action',
      commitmentPlural: 'Governance Actions',
      interactionSingular: 'Client Review',
      interactionPlural: 'Client Reviews',
    },
    issueCategories: [
      'Regulatory & Audit',
      'Settlement & Ledger SLA',
      'Data Residency & Security',
      'Commercial & Fee Schedule',
      'Core Banking Integration',
      'Risk Governance',
    ],
    interactionCategories: [
      'Risk & Compliance Review',
      'Executive Committee Sync',
      'Audit Evidence Call',
      'Incident Post-Mortem',
      'Renewal Negotiation',
    ],
  },
  'Retail & E-Commerce': {
    terminology: {
      accountSingular: 'Merchant',
      accountPlural: 'Merchants',
      issueSingular: 'Incident',
      issuePlural: 'Incidents',
      commitmentSingular: 'Follow-Up',
      commitmentPlural: 'Follow-Ups',
      interactionSingular: 'Merchant Touchpoint',
      interactionPlural: 'Merchant Touchpoints',
    },
    issueCategories: [
      'Checkout & Peak Latency',
      'POS & Store Sync',
      'Inventory Reconciliation',
      'Settlement & Billing',
      'Catalog Integration',
      'Peak Readiness',
    ],
    interactionCategories: [
      'Peak Season Readiness',
      'Merchant Success Sync',
      'Incident Escalation',
      'Expansion Planning',
      'Support Review',
    ],
  },
  'Logistics & Supply Chain': {
    terminology: {
      accountSingular: 'Shipper Account',
      accountPlural: 'Shipper Accounts',
      issueSingular: 'Exception',
      issuePlural: 'Exceptions',
      commitmentSingular: 'SLA Commitment',
      commitmentPlural: 'SLA Commitments',
      interactionSingular: 'Ops Touchpoint',
      interactionPlural: 'Ops Touchpoints',
    },
    issueCategories: [
      'EDI & Carrier Tracking',
      'Customs & Compliance',
      'Warehouse Latency',
      'Billing & Freight Audit',
      'Route SLA Breach',
      'API Integration',
    ],
    interactionCategories: [
      'Carrier Operations Review',
      'EDI Integration Sync',
      'Escalation Call',
      'Network Expansion',
      'Quarterly Business Review',
    ],
  },
  Telecommunications: {
    terminology: {
      accountSingular: 'Carrier Account',
      accountPlural: 'Carrier Accounts',
      issueSingular: 'Incident',
      issuePlural: 'Incidents',
      commitmentSingular: 'Commitment',
      commitmentPlural: 'Commitments',
      interactionSingular: 'Review',
      interactionPlural: 'Reviews',
    },
    issueCategories: [
      'NOC Alert & Telemetry',
      'SLA & Uptime Credit',
      'Carrier Billing Dispute',
      'Provisioning Integration',
      'Security Compliance',
    ],
    interactionCategories: [
      'NOC Escalation Call',
      'Executive Service Review',
      'Billing Reconciliation',
      'Architecture Workshop',
    ],
  },
  'Professional Services': {
    terminology: {
      accountSingular: 'Client',
      accountPlural: 'Clients',
      issueSingular: 'Matter',
      issuePlural: 'Matters',
      commitmentSingular: 'Deliverable',
      commitmentPlural: 'Deliverables',
      interactionSingular: 'Client Meeting',
      interactionPlural: 'Client Meetings',
    },
    issueCategories: [
      'Delivery Scope & Quality',
      'Engagement Billing',
      'Security & Confidentiality',
      'Resource Staffing',
      'Executive Alignment',
    ],
    interactionCategories: [
      'Partner Steering Sync',
      'Engagement Check-In',
      'Scope & Commercial Review',
      'Practice Expansion Call',
    ],
  },
};

export function ConfigStudioPage() {
  const { workspace, updateConfig, resetDemoWorkspace, busy } = useMci();
  const [draft, setDraft] = useState<OrganizationConfig | null>(null);
  const [segmentsText, setSegmentsText] = useState('');
  const [issueCatsText, setIssueCatsText] = useState('');
  const [intCatsText, setIntCatsText] = useState('');

  useEffect(() => {
    if (!workspace) return;
    setDraft(structuredClone(workspace.config));
    setSegmentsText(workspace.config.customerSegments.join(', '));
    setIssueCatsText(workspace.config.issueCategories.join(', '));
    setIntCatsText(workspace.config.interactionCategories.join(', '));
  }, [workspace]);

  if (!workspace || !draft) return null;

  const weightTotal =
    draft.healthWeights.interactionSentiment +
    draft.healthWeights.openIssueSeverity +
    draft.healthWeights.resolutionPerformance +
    draft.healthWeights.overdueCommitments +
    draft.healthWeights.engagementFrequency +
    draft.healthWeights.unresolvedRequirements;

  const applyIndustryPreset = (industry: IndustryName) => {
    const preset = INDUSTRY_PRESETS[industry];
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            primaryIndustry: industry,
            terminology: { ...preset.terminology },
            issueCategories: [...preset.issueCategories],
            interactionCategories: [...preset.interactionCategories],
          }
        : prev
    );
    setIssueCatsText(preset.issueCategories.join(', '));
    setIntCatsText(preset.interactionCategories.join(', '));
  };

  const handleWeightChange = (key: keyof HealthScoreWeights, val: number) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            healthWeights: {
              ...prev.healthWeights,
              [key]: Math.max(0, Math.min(100, val)),
            },
          }
        : prev
    );
  };

  const handleSave = async () => {
    const parseCsv = (str: string) =>
      str
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    await updateConfig({
      ...draft,
      customerSegments: parseCsv(segmentsText),
      issueCategories: parseCsv(issueCatsText),
      interactionCategories: parseCsv(intCatsText),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Admin &amp; Configuration Studio
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Adapt MyMark Customer Intelligence to any industry without code changes. Saving
            immediately updates terminology and recalculates all account health scores.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" loading={busy} onClick={resetDemoWorkspace}>
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Workspace
          </Button>
          <Button variant="accent" size="sm" loading={busy} onClick={handleSave}>
            <Save className="w-3.5 h-3.5" />
            Save &amp; Recalculate
          </Button>
        </div>
      </div>

      {/* Industry Preset Switcher */}
      <Panel>
        <SectionHeader
          title="Industry Blueprint Presets"
          description="Apply domain-specific terminology and taxonomies for any vertical with one click (editable below before saving)"
        />
        <div className="p-5 flex flex-wrap gap-2">
          {(Object.keys(INDUSTRY_PRESETS) as IndustryName[]).map((ind) => {
            const active = draft.primaryIndustry === ind;
            return (
              <button
                key={ind}
                type="button"
                onClick={() => applyIndustryPreset(ind)}
                className={`text-xs px-3 py-1.5 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 font-medium'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {ind}
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Organization Profile & Custom Terminology */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <SectionHeader
            title="Organization Profile & Custom Terminology"
            description="Labels update dynamically across sidebar navigation, tables, and reports"
          />
          <div className="p-5 space-y-4">
            <div>
              <InputLabel htmlFor="cfg-org">Organization Name</InputLabel>
              <input
                id="cfg-org"
                type="text"
                value={draft.organizationName}
                onChange={(e) => setDraft({ ...draft, organizationName: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <InputLabel htmlFor="t-acc-s">Account (Singular)</InputLabel>
                <input
                  id="t-acc-s"
                  type="text"
                  value={draft.terminology.accountSingular}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      terminology: { ...draft.terminology, accountSingular: e.target.value },
                    })
                  }
                  className={`${INPUT_CLASS} text-xs`}
                />
              </div>
              <div>
                <InputLabel htmlFor="t-acc-p">Account (Plural)</InputLabel>
                <input
                  id="t-acc-p"
                  type="text"
                  value={draft.terminology.accountPlural}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      terminology: { ...draft.terminology, accountPlural: e.target.value },
                    })
                  }
                  className={`${INPUT_CLASS} text-xs`}
                />
              </div>
              <div>
                <InputLabel htmlFor="t-iss-s">Issue (Singular)</InputLabel>
                <input
                  id="t-iss-s"
                  type="text"
                  value={draft.terminology.issueSingular}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      terminology: { ...draft.terminology, issueSingular: e.target.value },
                    })
                  }
                  className={`${INPUT_CLASS} text-xs`}
                />
              </div>
              <div>
                <InputLabel htmlFor="t-iss-p">Issue (Plural)</InputLabel>
                <input
                  id="t-iss-p"
                  type="text"
                  value={draft.terminology.issuePlural}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      terminology: { ...draft.terminology, issuePlural: e.target.value },
                    })
                  }
                  className={`${INPUT_CLASS} text-xs`}
                />
              </div>
              <div>
                <InputLabel htmlFor="t-cmt-s">Commitment (Singular)</InputLabel>
                <input
                  id="t-cmt-s"
                  type="text"
                  value={draft.terminology.commitmentSingular}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      terminology: { ...draft.terminology, commitmentSingular: e.target.value },
                    })
                  }
                  className={`${INPUT_CLASS} text-xs`}
                />
              </div>
              <div>
                <InputLabel htmlFor="t-cmt-p">Commitment (Plural)</InputLabel>
                <input
                  id="t-cmt-p"
                  type="text"
                  value={draft.terminology.commitmentPlural}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      terminology: { ...draft.terminology, commitmentPlural: e.target.value },
                    })
                  }
                  className={`${INPUT_CLASS} text-xs`}
                />
              </div>
            </div>
          </div>
        </Panel>

        {/* Health Score Weights */}
        <Panel>
          <SectionHeader
            title="Health Score Weights & Thresholds"
            description={`Weights are automatically normalized (current sum: ${weightTotal}%).`}
          />
          <div className="p-5 space-y-3.5">
            {(
              [
                ['interactionSentiment', 'Interaction Sentiment'],
                ['openIssueSeverity', 'Open Issue Severity'],
                ['resolutionPerformance', 'Resolution Performance'],
                ['overdueCommitments', 'Overdue Commitments'],
                ['engagementFrequency', 'Engagement Frequency'],
                ['unresolvedRequirements', 'Unresolved Requirements'],
              ] as [keyof HealthScoreWeights, string][]
            ).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{label}</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {draft.healthWeights[key]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={draft.healthWeights[key]}
                  onChange={(e) => handleWeightChange(key, Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
            ))}

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
              <div>
                <InputLabel htmlFor="thr-healthy">Healthy Min Score</InputLabel>
                <input
                  id="thr-healthy"
                  type="number"
                  min={50}
                  max={95}
                  value={draft.escalationThresholds.healthyMinScore}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      escalationThresholds: {
                        ...draft.escalationThresholds,
                        healthyMinScore: Number(e.target.value),
                      },
                    })
                  }
                  className={`${INPUT_CLASS} font-mono text-xs`}
                />
              </div>
              <div>
                <InputLabel htmlFor="thr-watch">Watchlist Min Score</InputLabel>
                <input
                  id="thr-watch"
                  type="number"
                  min={20}
                  max={75}
                  value={draft.escalationThresholds.watchlistMinScore}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      escalationThresholds: {
                        ...draft.escalationThresholds,
                        watchlistMinScore: Number(e.target.value),
                      },
                    })
                  }
                  className={`${INPUT_CLASS} font-mono text-xs`}
                />
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {/* Taxonomies & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <SectionHeader
            title="Segments & Taxonomies"
            description="Comma-separated lists used across intake forms, filters, and AI categorization"
          />
          <div className="p-5 space-y-4">
            <div>
              <InputLabel htmlFor="tax-seg">Customer Segments</InputLabel>
              <input
                id="tax-seg"
                type="text"
                value={segmentsText}
                onChange={(e) => setSegmentsText(e.target.value)}
                className={`${INPUT_CLASS} text-xs`}
              />
            </div>
            <div>
              <InputLabel htmlFor="tax-iss">Issue Categories</InputLabel>
              <textarea
                id="tax-iss"
                rows={2}
                value={issueCatsText}
                onChange={(e) => setIssueCatsText(e.target.value)}
                className={`${INPUT_CLASS} text-xs`}
              />
            </div>
            <div>
              <InputLabel htmlFor="tax-int">Interaction Categories</InputLabel>
              <textarea
                id="tax-int"
                rows={2}
                value={intCatsText}
                onChange={(e) => setIntCatsText(e.target.value)}
                className={`${INPUT_CLASS} text-xs`}
              />
            </div>
          </div>
        </Panel>

        <Panel>
          <SectionHeader
            title="Alert & Notification Preferences"
            description="Control which live governance alerts surface in the workspace notification center"
          />
          <div className="p-5 space-y-3 text-xs">
            {(
              [
                ['criticalEscalations', 'Critical & Escalated Issue Alerts'],
                ['overdueCommitments', 'Overdue Commitment Reminders'],
                ['healthScoreDropAlert', 'At-Risk Account Health Alerts'],
                ['weeklyExecutiveDigest', 'Weekly Executive Portfolio Digest'],
              ] as [keyof OrganizationConfig['notifications'], string][]
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 last:border-b-0 cursor-pointer"
              >
                <span className="font-medium text-slate-800">{label}</span>
                <input
                  type="checkbox"
                  checked={draft.notifications[key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      notifications: {
                        ...draft.notifications,
                        [key]: e.target.checked,
                      },
                    })
                  }
                />
              </label>
            ))}
          </div>
        </Panel>
      </div>

      {/* Role Permissions Matrix */}
      <Panel className="overflow-hidden">
        <SectionHeader
          title="Role Permissions Governance"
          description="Role-based operational permissions across analysis, AI action approval, escalation, and configuration"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4 text-center">Manage Accounts</th>
                <th className="py-2.5 px-4 text-center">Analyze Interactions</th>
                <th className="py-2.5 px-4 text-center">Approve AI Actions</th>
                <th className="py-2.5 px-4 text-center">Escalate Issues</th>
                <th className="py-2.5 px-4 text-center">Edit Config</th>
                <th className="py-2.5 px-4 text-center">Export Reports</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {draft.rolePermissions.map((rp, idx) => (
                <tr key={rp.role}>
                  <td className="py-3 px-4 font-medium text-slate-900">{rp.role}</td>
                  {(
                    [
                      'canManageAccounts',
                      'canAnalyzeInteractions',
                      'canApproveAiActions',
                      'canEscalateIssues',
                      'canEditConfig',
                      'canExportReports',
                    ] as const
                  ).map((permKey) => (
                    <td key={permKey} className="py-3 px-4 text-center">
                      <input
                        type="checkbox"
                        checked={rp[permKey]}
                        onChange={(e) => {
                          const next = [...draft.rolePermissions];
                          next[idx] = { ...rp, [permKey]: e.target.checked };
                          setDraft({ ...draft, rolePermissions: next });
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
