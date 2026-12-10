import { Conversation, EvaluationRun } from '../types/domain';

export interface ComputedAnalytics {
  totalConversations: number;
  qualifiedCount: number;
  handedOffCount: number;
  optedOutCount: number;
  followUpPendingCount: number;
  qualificationRate: number;
  handoffRate: number;
  optOutRate: number;
  avgMessagesPerConversation: number;
  dispositionBreakdown: { name: string; key: string; value: number }[];
  statusBreakdown: { name: string; key: string; value: number }[];
  objectionCategories: { category: string; count: number }[];
  volumeByDate: { date: string; conversations: number; qualified: number }[];
  evaluationSummary: {
    totalRuns: number;
    passRate: number;
    guardrailPassRate: number;
    avgScore: number;
  };
}

const DISPOSITION_LABELS: Record<string, string> = {
  open: 'Open',
  follow_up_scheduled: 'Follow-Up Scheduled',
  human_review: 'Human Review',
  closed_qualified: 'Closed Qualified',
  closed_opted_out: 'Opted Out',
  closed_unqualified: 'Closed Unqualified',
};

const STATUS_LABELS: Record<string, string> = {
  new: 'New',
  qualifying: 'Qualifying',
  qualified: 'Qualified',
  disqualified: 'Disqualified',
  handed_off: 'Handed Off',
  opted_out: 'Opted Out',
};

export function computeAnalytics(
  conversations: Conversation[],
  evaluationRuns: EvaluationRun[]
): ComputedAnalytics {
  const total = conversations.length;
  const qualifiedCount = conversations.filter((c) => c.qualificationStatus === 'qualified').length;
  const handedOffCount = conversations.filter(
    (c) => c.handoffRequested || c.qualificationStatus === 'handed_off'
  ).length;
  const optedOutCount = conversations.filter((c) => c.qualificationStatus === 'opted_out').length;
  const followUpPendingCount = conversations.filter((c) => c.followUpRequired).length;

  const totalMessages = conversations.reduce((acc, c) => acc + (c.messageCount || 0), 0);

  const dispositionMap = new Map<string, number>();
  const statusMap = new Map<string, number>();
  const objectionMap = new Map<string, number>();
  const dateMap = new Map<string, { conversations: number; qualified: number }>();

  for (const c of conversations) {
    dispositionMap.set(c.disposition, (dispositionMap.get(c.disposition) ?? 0) + 1);
    statusMap.set(c.qualificationStatus, (statusMap.get(c.qualificationStatus) ?? 0) + 1);

    for (const obj of c.objections || []) {
      const normalized = obj.trim();
      if (normalized) {
        objectionMap.set(normalized, (objectionMap.get(normalized) ?? 0) + 1);
      }
    }

    const dayKey = (c.createdAt || new Date().toISOString()).slice(0, 10);
    const existing = dateMap.get(dayKey) ?? { conversations: 0, qualified: 0 };
    existing.conversations += 1;
    if (c.qualificationStatus === 'qualified') {
      existing.qualified += 1;
    }
    dateMap.set(dayKey, existing);
  }

  const dispositionBreakdown = Array.from(dispositionMap.entries())
    .map(([key, value]) => ({
      key,
      name: DISPOSITION_LABELS[key] ?? key,
      value,
    }))
    .sort((a, b) => b.value - a.value);

  const statusBreakdown = Array.from(statusMap.entries())
    .map(([key, value]) => ({
      key,
      name: STATUS_LABELS[key] ?? key,
      value,
    }))
    .sort((a, b) => b.value - a.value);

  const objectionCategories = Array.from(objectionMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const volumeByDate = Array.from(dateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stats]) => ({
      date,
      conversations: stats.conversations,
      qualified: stats.qualified,
    }));

  const totalRuns = evaluationRuns.length;
  const passedRuns = evaluationRuns.filter((r) => r.status === 'passed').length;
  const guardrailPassedRuns = evaluationRuns.filter((r) => r.guardrailPassed).length;
  const totalScore = evaluationRuns.reduce((acc, r) => acc + (r.overallScore || 0), 0);

  return {
    totalConversations: total,
    qualifiedCount,
    handedOffCount,
    optedOutCount,
    followUpPendingCount,
    qualificationRate: total > 0 ? Math.round((qualifiedCount / total) * 1000) / 10 : 0,
    handoffRate: total > 0 ? Math.round((handedOffCount / total) * 1000) / 10 : 0,
    optOutRate: total > 0 ? Math.round((optedOutCount / total) * 1000) / 10 : 0,
    avgMessagesPerConversation: total > 0 ? Math.round((totalMessages / total) * 10) / 10 : 0,
    dispositionBreakdown,
    statusBreakdown,
    objectionCategories,
    volumeByDate,
    evaluationSummary: {
      totalRuns,
      passRate: totalRuns > 0 ? Math.round((passedRuns / totalRuns) * 1000) / 10 : 0,
      guardrailPassRate:
        totalRuns > 0 ? Math.round((guardrailPassedRuns / totalRuns) * 1000) / 10 : 0,
      avgScore: totalRuns > 0 ? Math.round((totalScore / totalRuns) * 10) / 10 : 0,
    },
  };
}
