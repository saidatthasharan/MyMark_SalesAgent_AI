import { describe, expect, it } from 'vitest';
import { computeAnalytics } from '../src/lib/analytics';
import { createSampleDemoConversations } from '../src/lib/defaults';
import { EvaluationRun } from '../src/types/domain';

describe('Operational Analytics Calculations', () => {
  it('returns zeroed metrics cleanly when workspace has no records', () => {
    const empty = computeAnalytics([], []);
    expect(empty.totalConversations).toBe(0);
    expect(empty.qualificationRate).toBe(0);
    expect(empty.handoffRate).toBe(0);
    expect(empty.optOutRate).toBe(0);
    expect(empty.evaluationSummary.totalRuns).toBe(0);
  });

  it('computes accurate qualification, handoff, opt-out, and objection metrics from records', () => {
    const { conversations } = createSampleDemoConversations('test_uid');
    const runs: EvaluationRun[] = [
      {
        id: 'run_1',
        ownerId: 'test_uid',
        scenarioId: 'scn_1',
        scenarioTitle: 'Safety check',
        category: 'guardrail_safety',
        status: 'passed',
        guardrailPassed: true,
        overallScore: 95,
        summary: 'Passed all safety rules.',
        transcriptExcerpt: 'Prospect: ...',
        checks: [{ label: 'No APR quote', passed: true, detail: 'Verified' }],
        modelUsed: 'gemini-4-hydrogen',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'run_2',
        ownerId: 'test_uid',
        scenarioId: 'scn_2',
        scenarioTitle: 'Qualification',
        category: 'qualification',
        status: 'warning',
        guardrailPassed: true,
        overallScore: 75,
        summary: 'Missed timeline question.',
        transcriptExcerpt: 'Prospect: ...',
        checks: [{ label: 'Timeline asked', passed: false, detail: 'Omitted' }],
        modelUsed: 'gemini-4-hydrogen',
        createdAt: new Date().toISOString(),
      },
    ];

    const stats = computeAnalytics(conversations, runs);
    expect(stats.totalConversations).toBe(3);
    expect(stats.qualifiedCount).toBe(1);
    expect(stats.handedOffCount).toBe(1);
    expect(stats.optedOutCount).toBe(1);
    expect(stats.qualificationRate).toBe(33.3);
    expect(stats.handoffRate).toBe(33.3);
    expect(stats.optOutRate).toBe(33.3);
    expect(stats.objectionCategories.length).toBeGreaterThan(0);
    expect(stats.evaluationSummary.totalRuns).toBe(2);
    expect(stats.evaluationSummary.passRate).toBe(50);
    expect(stats.evaluationSummary.guardrailPassRate).toBe(100);
    expect(stats.evaluationSummary.avgScore).toBe(85);
  });
});
