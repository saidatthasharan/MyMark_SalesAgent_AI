// ============================================================================
// MyMark Conversation Intelligence — Configuration-Driven Classification Service
// Classifies completed interactions strictly from TenantConfig rules instead of
// hardcoded financial-services branches. Unknown/low-confidence interactions
// fall back to `general_review` flagged for human review.
// ============================================================================

import {
  ClassificationRule,
  CompletedInteraction,
  RoutingRule,
  TenantConfig,
  UrgencyLevel,
} from '../src/types/ci';

export interface ClassificationOutcome {
  issueCategory: string;
  displayLabel: string;
  businessFunction: string;
  intentType: 'new_request' | 'existing_issue' | 'follow_up' | 'unclear';
  confidence: number;
  matchedRuleId?: string;
  matchedKeywords: string[];
  isAmbiguousCategory: boolean;
  humanReviewRequired: boolean;
  recommendedRoutingRule: RoutingRule;
  defaultIssueHandoff: boolean;
  legacyCrmCaseCompatible: boolean;
  urgency: UrgencyLevel;
}

const URGENCY_HIGH_SIGNALS = [
  'urgent',
  'asap',
  'immediately',
  'today',
  'deadline',
  'escalat',
  'outage',
  'down',
  'stopped',
  'breach',
  '4 days',
  '72 hours',
  '96 hours',
  'frustrat',
  'unacceptable',
  'cancel',
  'legal',
  'regulator',
];

const URGENCY_CRITICAL_SIGNALS = [
  'outage',
  'production down',
  'plant downtime',
  'privacy breach',
  'hipaa',
  'wrong patient',
  'cold chain',
  'temperature excursion',
  'circuit down',
  'executive escalation',
];

export function classifyInteractionFromConfig(
  interaction: CompletedInteraction,
  tenantConfig: TenantConfig,
  slaBreachedConfirmed = false
): ClassificationOutcome {
  const fullText = interaction.segments
    .map((s) => s.redactedText)
    .join(' ')
    .toLowerCase();

  const domainHint = (interaction.businessDomain || '').toLowerCase();
  const combinedSearchSpace = `${fullText} ${domainHint}`;

  let bestRule: ClassificationRule | null = null;
  let bestMatches: string[] = [];
  let bestScore = 0;

  for (const rule of tenantConfig.classificationRules) {
    const matches: string[] = [];
    for (const kw of rule.keywords) {
      const normalized = kw.toLowerCase().trim();
      if (normalized && combinedSearchSpace.includes(normalized)) {
        matches.push(kw);
      }
    }
    if (matches.length === 0) continue;

    // Slight boost for active industry-native rules over compatibility rules unless
    // the compatibility rule has strictly more keyword matches.
    const isCompatibilityRule = rule.ruleId.startsWith('cls_compat_');
    const score = matches.length * 10 + (isCompatibilityRule ? 0 : 3);
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
      bestMatches = matches;
    }
  }

  // Determine urgency from observable transcript keywords & verified ERP SLA state
  let urgency: UrgencyLevel = bestRule?.defaultPriority ?? 'medium';
  if (slaBreachedConfirmed || URGENCY_CRITICAL_SIGNALS.some((s) => fullText.includes(s))) {
    urgency = 'urgent';
  } else if (URGENCY_HIGH_SIGNALS.some((s) => fullText.includes(s))) {
    urgency = urgency === 'urgent' ? 'urgent' : 'high';
  }

  const fallbackRoutingRule: RoutingRule = tenantConfig.routingRules.find(
    (r) => r.issueCategory === 'general_review'
  ) ?? {
    ruleId: 'rt_fallback_general_review',
    issueCategory: 'general_review',
    departmentId: 'dept_general_review',
    departmentName: 'Operations Review Queue',
    queueName: 'Unclassified & Human Review Triage',
    priority: urgency,
    isSalesLead: false,
  };

  if (!bestRule) {
    return {
      issueCategory: 'general_review',
      displayLabel: 'General Review (Unclassified)',
      businessFunction: 'Cross-Functional Operations Review',
      intentType: 'unclear',
      confidence: 0.42,
      matchedRuleId: undefined,
      matchedKeywords: [],
      isAmbiguousCategory: true,
      humanReviewRequired: true,
      recommendedRoutingRule: { ...fallbackRoutingRule, priority: urgency },
      defaultIssueHandoff: false,
      legacyCrmCaseCompatible: false,
      urgency,
    };
  }

  const matchedRouting =
    tenantConfig.routingRules.find((r) => r.issueCategory === bestRule!.category) ??
    tenantConfig.routingRules.find((r) => r.departmentId === bestRule!.targetDepartmentId) ?? {
      ruleId: `rt_derived_${bestRule.category}`,
      issueCategory: bestRule.category,
      departmentId: bestRule.targetDepartmentId,
      departmentName: bestRule.displayLabel,
      queueName: `${bestRule.displayLabel} Queue`,
      priority: urgency,
      isSalesLead: bestRule.defaultIsSalesLead,
    };

  const confidence = Math.min(0.96, Number((0.68 + bestMatches.length * 0.08).toFixed(2)));
  const isAmbiguousCategory = bestMatches.length === 1 && confidence < 0.72;

  return {
    issueCategory: bestRule.category,
    displayLabel: bestRule.displayLabel,
    businessFunction: bestRule.businessFunction,
    intentType: bestRule.intentType,
    confidence,
    matchedRuleId: bestRule.ruleId,
    matchedKeywords: bestMatches,
    isAmbiguousCategory,
    humanReviewRequired:
      isAmbiguousCategory && tenantConfig.workflowSettings.flagUnknownCategoryForHumanReview,
    recommendedRoutingRule: {
      ...matchedRouting,
      priority: urgency,
    },
    defaultIssueHandoff: bestRule.defaultIssueHandoff,
    legacyCrmCaseCompatible: Boolean(bestRule.legacyCrmCaseCompatible),
    urgency,
  };
}
