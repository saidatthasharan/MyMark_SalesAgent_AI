import React from 'react';
import { useCi } from '../../context/CiContext';
import {
  Banner,
  EmptyState,
  formatLabel,
  formatShortDate,
  MetricTile,
  Panel,
  SectionHeader,
} from '../../components/ui/Primitives';

export function CiPulsePage() {
  const { workspace } = useCi();
  const pulse = workspace?.customerPulse;

  if (!pulse) {
    return (
      <Panel>
        <EmptyState
          title="Customer Pulse not available"
          description="Ingest and analyse completed interactions to aggregate observable cohort-safe Customer Pulse insights."
        />
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      <Banner
        tone={pulse.sufficientCohort ? 'success' : 'warn'}
        title={
          pulse.sufficientCohort
            ? 'Cohort Threshold Met'
            : `Small-Sample Qualification Active (${pulse.sampleSize}/${pulse.minCohortSize})`
        }
        message={pulse.cohortQualificationNotice}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Analysed Sample Size"
          value={`${pulse.sampleSize} / ${pulse.totalIngestedDenominator}`}
          subtext={`Min cohort threshold: ${pulse.minCohortSize}`}
        />
        <MetricTile
          label="Verifiably Missed Commitments"
          value={pulse.missedCommitmentsCount}
          subtext="Grounded in ERP/CRM SLA evidence"
        />
        <MetricTile
          label="Missing Policy Gaps"
          value={pulse.policyGapCount}
          subtext="Interactions lacking approved policy"
        />
        <MetricTile
          label="Data Freshness"
          value={formatShortDate(pulse.dataFreshnessAt)}
          subtext={pulse.timeRangeLabel}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top Requirements */}
        <Panel>
          <SectionHeader
            title="Top Customer Requirements"
            description={
              pulse.sufficientCohort
                ? 'Percentage shares calculated over analysed denominator.'
                : 'Raw counts shown; trend percentages suppressed until minimum cohort size is reached.'
            }
          />
          <div className="p-5 space-y-2.5 text-xs">
            {pulse.topRequirements.length === 0 ? (
              <p className="text-slate-500">No analysed interactions yet.</p>
            ) : (
              pulse.topRequirements.map((item) => (
                <div
                  key={item.category}
                  className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0"
                >
                  <span className="font-medium text-slate-900">{formatLabel(item.category)}</span>
                  <span className="font-mono text-slate-600">
                    {item.count} interaction(s)
                    {pulse.sufficientCohort
                      ? ` (${item.sharePct}%)`
                      : ' (% suppressed < min cohort)'}
                  </span>
                </div>
              ))
            )}
          </div>
        </Panel>

        {/* Department Friction & SLA Breaches */}
        <Panel>
          <SectionHeader
            title="Department Friction & Verified SLA Breaches"
            description="Departments with unresolved needs or ERP-confirmed SLA breaches."
          />
          <div className="p-5 space-y-2.5 text-xs">
            {pulse.departmentFriction.length === 0 ? (
              <p className="text-slate-500">No departmental friction recorded yet.</p>
            ) : (
              pulse.departmentFriction.map((d) => (
                <div
                  key={d.department}
                  className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0"
                >
                  <span className="font-medium text-slate-900">{d.department}</span>
                  <span className="font-mono text-slate-600">
                    {d.openOrUnresolved} open · {d.slaBreaches} SLA breach(es)
                  </span>
                </div>
              ))
            )}
          </div>
        </Panel>

        {/* Observable Complaint & Urgency Signals */}
        <Panel>
          <SectionHeader
            title="Observable Dissatisfaction & Urgency Signals"
            description="Strictly derived from customer-stated quotes—never inferred emotional profiling."
          />
          <div className="p-5 space-y-2.5 text-xs">
            {pulse.complaintTrends.length === 0 ? (
              <p className="text-slate-500">No observable dissatisfaction signals recorded.</p>
            ) : (
              pulse.complaintTrends.map((c) => (
                <div
                  key={c.label}
                  className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0"
                >
                  <span className="font-medium text-slate-900">{formatLabel(c.label)}</span>
                  <span className="font-mono text-slate-600">{c.count} occurrence(s)</span>
                </div>
              ))
            )}
          </div>
        </Panel>

        {/* Multilingual & Source Coverage */}
        <Panel>
          <SectionHeader
            title="Language Distribution & Source Coverage"
            description="Multilingual code-mixed breakdown and originating interaction providers."
          />
          <div className="p-5 space-y-4 text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-800">Languages &amp; Code-Mix Styles</p>
              {pulse.languageDistribution.length === 0 ? (
                <p className="text-slate-500">None recorded yet.</p>
              ) : (
                pulse.languageDistribution.map((l, idx) => (
                  <div key={idx} className="flex items-center justify-between text-slate-700">
                    <span>
                      {l.language} ({l.style})
                    </span>
                    <span className="font-mono">{l.count}</span>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-1.5 pt-3 border-t border-slate-200/80">
              <p className="font-semibold text-slate-800">Source Provider Coverage</p>
              {pulse.sourceCoverage.map((s) => (
                <div key={s.provider} className="flex items-center justify-between text-slate-700">
                  <span>{s.provider}</span>
                  <span className="font-mono">{s.count}</span>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      {/* Explicit Methodology & Limitations */}
      <Panel className="p-5 space-y-2 text-xs">
        <p className="font-semibold text-slate-900">Methodology &amp; Explicit Limitations</p>
        <ul className="space-y-1 text-slate-600 leading-relaxed">
          {pulse.limitations.map((lim, idx) => (
            <li key={idx}>• {lim}</li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
