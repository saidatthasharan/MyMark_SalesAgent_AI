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
          description="Ingest and analyse completed interactions to aggregate observable cohort-safe Voice-of-Customer insights."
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
          tone={pulse.missedCommitmentsCount > 0 ? 'error' : 'ok'}
          subtext="Grounded in verified operational SLA evidence"
        />
        <MetricTile
          label="Missing Policy Gaps"
          value={pulse.policyGapCount}
          tone={pulse.policyGapCount > 0 ? 'warn' : 'ok'}
          subtext="Interactions lacking an approved category policy"
        />
        <MetricTile
          label="Data Freshness"
          value={formatShortDate(pulse.dataFreshnessAt)}
          subtext={pulse.timeRangeLabel}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Sentiment & Urgency Trends */}
        <Panel>
          <SectionHeader
            title="Voice-of-Customer Sentiment & Urgency"
            description="Observable sentiment derived strictly from customer statements; trend percentages activate at min cohort threshold."
          />
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div className="space-y-2">
              <p className="font-semibold text-slate-900">Sentiment Breakdown</p>
              {pulse.sentimentDistribution.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                >
                  <span className="text-slate-700">{formatLabel(item.label)}</span>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {item.count}
                    {item.sharePct !== null ? ` (${item.sharePct}%)` : ''}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <p className="font-semibold text-slate-900">Urgency Patterns</p>
              {pulse.urgencyDistribution.map((u) => (
                <div
                  key={u.level}
                  className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                >
                  <span className="text-slate-700">{formatLabel(u.level)}</span>
                  <span className="font-mono text-slate-900 tabular-nums">{u.count}</span>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        {/* Top Customer Requirements & Themes */}
        <Panel>
          <SectionHeader
            title="Top Interaction Themes & Requirements"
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
                  <span className="font-mono text-slate-600 tabular-nums">
                    {item.count} interaction(s)
                    {pulse.sufficientCohort && item.sharePct !== null
                      ? ` (${item.sharePct}%)`
                      : ' (% suppressed < min cohort)'}
                  </span>
                </div>
              ))
            )}
          </div>
        </Panel>

        {/* Emerging Concerns & Repeated Complaints */}
        <Panel>
          <SectionHeader
            title="Emerging Concerns & Observable Dissatisfaction"
            description="Quoted pain points and repeated complaint signals — never inferred emotional profiling."
          />
          <div className="p-5 space-y-4 text-xs">
            <div className="space-y-2">
              <p className="font-semibold text-slate-900">Emerging Customer Concerns</p>
              {pulse.emergingConcerns.length === 0 ? (
                <p className="text-slate-500">No recurring pain points recorded yet.</p>
              ) : (
                pulse.emergingConcerns.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <span className="text-slate-700 leading-relaxed">{c.concern}</span>
                    <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                      ×{c.count}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200/80">
              <p className="font-semibold text-slate-900">Repeated Escalation / Complaint Signals</p>
              {pulse.complaintTrends.length === 0 ? (
                <p className="text-slate-500">No explicit complaint signals recorded.</p>
              ) : (
                pulse.complaintTrends.map((c) => (
                  <div
                    key={c.label}
                    className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <span className="text-slate-800">{c.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">{c.count}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </Panel>

        {/* Department Friction + Multilingual & Source Coverage */}
        <Panel>
          <SectionHeader
            title="Department Friction, Languages & Source Coverage"
            description="Unresolved needs by receiving department plus multilingual and provider coverage."
          />
          <div className="p-5 space-y-4 text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-900">Department Friction &amp; SLA Breaches</p>
              {pulse.departmentFriction.length === 0 ? (
                <p className="text-slate-500">No departmental friction recorded yet.</p>
              ) : (
                pulse.departmentFriction.map((d) => (
                  <div
                    key={d.department}
                    className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0"
                  >
                    <span className="font-medium text-slate-900">{d.department}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {d.openOrUnresolved} open · {d.slaBreaches} SLA breach(es)
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-1.5 pt-3 border-t border-slate-200/80">
              <p className="font-semibold text-slate-900">Languages &amp; Source Providers</p>
              {pulse.languageDistribution.map((l, idx) => (
                <div key={idx} className="flex items-center justify-between text-slate-700">
                  <span>
                    {l.language} ({l.style})
                  </span>
                  <span className="font-mono tabular-nums">{l.count}</span>
                </div>
              ))}
              {pulse.sourceCoverage.map((s) => (
                <div key={s.provider} className="flex items-center justify-between text-slate-500">
                  <span>{s.provider}</span>
                  <span className="font-mono tabular-nums">{s.count}</span>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      {/* Explicit Methodology & Limitations */}
      <Panel className="p-5 space-y-2 text-xs">
        <p className="font-semibold text-slate-900">Methodology &amp; Explicit Privacy Limitations</p>
        <ul className="space-y-1 text-slate-600 leading-relaxed">
          {pulse.limitations.map((lim, idx) => (
            <li key={idx}>• {lim}</li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
