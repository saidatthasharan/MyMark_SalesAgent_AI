import {
  AccountHealthSnapshot,
  AccountRecord,
  CommitmentRecord,
  HealthCategory,
  HealthFactorBreakdown,
  InteractionRecord,
  IssueRecord,
  OrganizationConfig,
} from '../src/types/mci';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function isDatePast(isoDate: string, nowMs = Date.now()): boolean {
  const parsed = Date.parse(isoDate);
  return !Number.isNaN(parsed) && parsed < nowMs;
}

/**
 * Pure, explainable weighted Customer Health engine.
 * Calculates 0-100 health strictly from observable records and configured org weights.
 * Never claims churn certainty or fabricates financial/revenue figures.
 */
export function calculateAccountHealth(
  account: AccountRecord,
  interactions: InteractionRecord[],
  issues: IssueRecord[],
  commitments: CommitmentRecord[],
  config: OrganizationConfig,
  nowMs = Date.now()
): AccountHealthSnapshot {
  const acctInteractions = interactions
    .filter((i) => i.accountId === account.id)
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  const acctIssues = issues.filter((iss) => iss.accountId === account.id);
  const acctCommitments = commitments.filter((c) => c.accountId === account.id);

  // 1. Interaction Sentiment (0-100 mapped from -100..+100 average over recent 5 interactions)
  const recentInteractions = acctInteractions.slice(0, 5);
  const avgSentimentRaw =
    recentInteractions.length > 0
      ? recentInteractions.reduce((sum, i) => sum + i.analysis.sentimentScore, 0) /
        recentInteractions.length
      : 10;
  const sentimentScore = Math.round(clamp((avgSentimentRaw + 100) / 2, 5, 100));

  // 2. Open Issue Severity (100 minus weighted penalties for open Critical/High/Medium/Low issues)
  const openIssues = acctIssues.filter((i) => i.status !== 'Resolved' && i.status !== 'Closed');
  let severityPenalty = 0;
  for (const iss of openIssues) {
    const base =
      iss.severity === 'Critical'
        ? 30
        : iss.severity === 'High'
          ? 18
          : iss.severity === 'Medium'
            ? 9
            : 4;
    const escalatedExtra = iss.status === 'Escalated' ? 10 : 0;
    severityPenalty += base + escalatedExtra;
  }
  const openIssueScore = Math.round(clamp(100 - severityPenalty, 5, 100));

  // 3. Resolution Performance (ratio of resolved/on-time vs overdue open issues)
  const resolvedIssues = acctIssues.filter((i) => i.status === 'Resolved' || i.status === 'Closed');
  const overdueOpenIssues = openIssues.filter((i) => isDatePast(i.targetResolutionDate, nowMs));
  const resolutionScore =
    acctIssues.length === 0
      ? 92
      : Math.round(
          clamp(
            (resolvedIssues.length / acctIssues.length) * 65 +
              35 -
              overdueOpenIssues.length * 18,
            10,
            100
          )
        );

  // 4. Overdue Commitments
  const overdueCommitments = acctCommitments.filter(
    (c) =>
      c.status === 'Overdue' ||
      ((c.status === 'Open' || c.status === 'In Progress') && isDatePast(c.dueDate, nowMs))
  );
  const completedCommitments = acctCommitments.filter((c) => c.status === 'Completed');
  const commitmentScore =
    acctCommitments.length === 0
      ? 90
      : Math.round(
          clamp(
            95 -
              overdueCommitments.length * 22 +
              Math.min(10, completedCommitments.length * 3),
            10,
            100
          )
        );

  // 5. Engagement Frequency (interactions in the last 45 days)
  const fortyFiveDaysAgo = nowMs - 45 * 24 * 3600 * 1000;
  const recentCount = acctInteractions.filter(
    (i) => Date.parse(i.occurredAt) >= fortyFiveDaysAgo
  ).length;
  const engagementScore =
    recentCount >= 3 ? 95 : recentCount === 2 ? 82 : recentCount === 1 ? 68 : 42;

  // 6. Unresolved Requirements & Escalation Signals across recent interactions
  const unresolvedReqCount = recentInteractions.reduce(
    (sum, i) => sum + i.analysis.unresolvedQuestions.length + i.analysis.escalationSignals.length,
    0
  );
  const unresolvedScore = Math.round(clamp(100 - unresolvedReqCount * 11, 15, 100));

  // Normalize weights safely so any admin weight edit always totals 100%
  const w = config.healthWeights;
  const weightSum =
    Math.max(
      1,
      w.interactionSentiment +
        w.openIssueSeverity +
        w.resolutionPerformance +
        w.overdueCommitments +
        w.engagementFrequency +
        w.unresolvedRequirements
    );

  const buildFactor = (
    key: keyof OrganizationConfig['healthWeights'],
    label: string,
    rawScore: number,
    explanation: string
  ): HealthFactorBreakdown => {
    const normalizedPct = Math.round((w[key] / weightSum) * 100);
    return {
      key,
      label,
      weightPct: normalizedPct,
      rawScore,
      weightedContribution: Number(((rawScore * w[key]) / weightSum).toFixed(1)),
      explanation,
    };
  };

  const factors: HealthFactorBreakdown[] = [
    buildFactor(
      'interactionSentiment',
      'Interaction Sentiment',
      sentimentScore,
      recentInteractions.length > 0
        ? `Average sentiment index ${Math.round(avgSentimentRaw)} across ${recentInteractions.length} recent interaction(s).`
        : 'No recent interactions logged; neutral baseline applied.'
    ),
    buildFactor(
      'openIssueSeverity',
      'Open Issue Severity',
      openIssueScore,
      openIssues.length === 0
        ? 'No open customer issues.'
        : `${openIssues.length} open issue(s), including ${openIssues.filter((i) => i.severity === 'Critical' || i.severity === 'High').length} Critical/High severity.`
    ),
    buildFactor(
      'resolutionPerformance',
      'Issue Resolution Performance',
      resolutionScore,
      `${resolvedIssues.length}/${acctIssues.length} issue(s) resolved; ${overdueOpenIssues.length} past target date.`
    ),
    buildFactor(
      'overdueCommitments',
      'Commitment Follow-Through',
      commitmentScore,
      `${overdueCommitments.length} overdue commitment(s); ${completedCommitments.length} completed.`
    ),
    buildFactor(
      'engagementFrequency',
      'Engagement Cadence',
      engagementScore,
      `${recentCount} interaction(s) recorded within the last 45 days.`
    ),
    buildFactor(
      'unresolvedRequirements',
      'Unresolved Questions & Escalations',
      unresolvedScore,
      `${unresolvedReqCount} open customer question(s) or escalation signal(s) in recent interactions.`
    ),
  ];

  const overallScore = Math.round(
    clamp(
      factors.reduce((sum, f) => sum + f.weightedContribution, 0),
      0,
      100
    )
  );

  const category: HealthCategory =
    overallScore >= config.escalationThresholds.healthyMinScore
      ? 'Healthy'
      : overallScore >= config.escalationThresholds.watchlistMinScore
        ? 'Watchlist'
        : 'At Risk';

  const prevHistory = account.baselineHealthHistory || [];
  const lastBaseline = prevHistory.length > 0 ? prevHistory[prevHistory.length - 1].score : overallScore;
  const trendDelta = overallScore - lastBaseline;

  const history = [
    ...prevHistory.slice(-5),
    { month: 'Current', score: overallScore },
  ];

  // Collect strictly observed risk signals (never fabricate churn certainties)
  const observedRiskSignals: string[] = [];
  if (openIssues.some((i) => i.status === 'Escalated')) {
    observedRiskSignals.push(
      `${openIssues.filter((i) => i.status === 'Escalated').length} active escalated issue(s) requiring management oversight.`
    );
  }
  if (overdueOpenIssues.length > 0) {
    observedRiskSignals.push(`${overdueOpenIssues.length} open issue(s) past target resolution date.`);
  }
  if (overdueCommitments.length > 0) {
    observedRiskSignals.push(`${overdueCommitments.length} commitment(s) past due date.`);
  }
  if (avgSentimentRaw < -15) {
    observedRiskSignals.push('Recent interaction sentiment is trending negative based on customer statements.');
  }
  const latestRetentionSignals = recentInteractions.flatMap((i) => i.analysis.retentionRiskSignals);
  if (latestRetentionSignals.length > 0) {
    observedRiskSignals.push(latestRetentionSignals[0].text);
  }
  if (recentCount === 0) {
    observedRiskSignals.push('No recorded customer interactions in the past 45 days.');
  }

  const riskExplanation =
    observedRiskSignals.length > 0
      ? `Observed indicators contributing to ${category} status (${overallScore}/100): ${observedRiskSignals.slice(0, 2).join(' ')}`
      : `Account demonstrates steady operational performance (${overallScore}/100) with strong engagement and timely commitment follow-through.`;

  const recommendedNextBestAction =
    category === 'At Risk'
      ? `Schedule an executive recovery review with ${account.ownerName} to close ${openIssues.length} open issue(s) and address ${overdueCommitments.length} overdue commitment(s).`
      : category === 'Watchlist'
        ? `Prioritize resolving open ${config.terminology.issuePlural.toLowerCase()} and confirm delivery dates on pending commitments before the next cadence check-in.`
        : `Maintain proactive cadence and review documented expansion or adoption opportunities from recent interactions.`;

  return {
    accountId: account.id,
    overallScore,
    category,
    trendDelta,
    factors,
    history,
    observedRiskSignals,
    riskExplanation,
    recommendedNextBestAction,
    methodologyNote:
      'Explainable weighted score derived solely from observed interactions, issues, and commitments. Indicates operational risk signals—not a guaranteed churn prediction.',
    calculatedAt: new Date(nowMs).toISOString(),
  };
}
