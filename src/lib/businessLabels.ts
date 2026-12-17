// ============================================================================
// MyMark Conversation Intelligence — Business-Friendly Copy & Label Registry
// Translates internal/technical statuses and enums into clear, plain business
// English while preserving underlying types and API contracts unchanged.
// ============================================================================

import {
  CompletedInteraction,
  ConnectorStatus,
  FactClassification,
  InteractionAnalysis,
  InteractionChannel,
  PolicyApprovalStatus,
  ProposedAction,
  SentimentLabel,
  TenantRole,
  UrgencyLevel,
} from '../types/ci';

export type BusinessConversationStatus =
  | 'received'
  | 'being_analysed'
  | 'ready_for_review'
  | 'review_required'
  | 'completed'
  | 'failed';

export const CONTEXTUAL_HELP = {
  sentiment:
    'An indication of how the customer appears to feel based on what they said in the conversation.',
  recommendedAction:
    'A suggested next step based on the conversation. Review it and confirm before sending it to a connected system.',
  evidence:
    'The exact part of the original conversation or verified business record that supports this finding.',
  customerMatching:
    'Identifying which existing customer record this conversation belongs to using a verified account or order reference.',
  businessRules:
    'Your organisation’s approved guidelines and service standards checked automatically against each conversation.',
  feedbackTrends:
    'Aggregated patterns across analysed conversations. Percentages are shown once enough conversations are collected to avoid skewed results.',
  analysisQuality:
    'Automated checks that confirm summaries, routing recommendations, and supporting evidence stay accurate across industries.',
} as const;

export function getBusinessConversationStatus(
  interaction: CompletedInteraction
): { key: BusinessConversationStatus; label: string; tone: 'ok' | 'warn' | 'error' | 'accent' | 'neutral' } {
  if (interaction.processingStatus === 'failed') {
    return { key: 'failed', label: 'Failed', tone: 'error' };
  }
  if (interaction.processingStatus === 'processing') {
    return { key: 'being_analysed', label: 'Being analysed', tone: 'accent' };
  }
  if (interaction.processingStatus === 'ingested') {
    return { key: 'received', label: 'Received', tone: 'neutral' };
  }
  if (interaction.reviewStatus === 'reviewed') {
    return { key: 'completed', label: 'Completed', tone: 'ok' };
  }
  if (
    interaction.processingStatus === 'needs_review' ||
    interaction.processingStatus === 'awaiting_review' ||
    interaction.reviewStatus === 'escalated' ||
    interaction.correlation.status !== 'matched_verified_id'
  ) {
    return { key: 'review_required', label: 'Review required', tone: 'warn' };
  }
  return { key: 'ready_for_review', label: 'Ready for review', tone: 'accent' };
}

export function isConversationNeedingReview(interaction: CompletedInteraction): boolean {
  const status = getBusinessConversationStatus(interaction).key;
  return status === 'review_required' || status === 'ready_for_review';
}

export function getChannelLabel(channel: InteractionChannel): string {
  switch (channel) {
    case 'ai_voice_call':
      return 'AI voice call';
    case 'human_voice_call':
      return 'Phone call';
    case 'contact_centre':
      return 'Contact centre call';
    case 'meeting_transcript':
      return 'Meeting';
    case 'customer_email':
      return 'Email';
    case 'chat_conversation':
      return 'Chat';
    case 'manual_entry':
      return 'Manual note';
    default:
      return 'Conversation';
  }
}

export function getSentimentMeta(sentiment: SentimentLabel): {
  label: string;
  tone: 'ok' | 'warn' | 'error' | 'neutral';
} {
  switch (sentiment) {
    case 'positive':
      return { label: 'Positive', tone: 'ok' };
    case 'negative':
      return { label: 'Negative', tone: 'error' };
    case 'mixed':
      return { label: 'Mixed', tone: 'warn' };
    case 'neutral':
    default:
      return { label: 'Neutral', tone: 'neutral' };
  }
}

export function getPriorityMeta(priority: UrgencyLevel): {
  label: string;
  tone: 'error' | 'warn' | 'accent' | 'neutral';
  rank: number;
} {
  switch (priority) {
    case 'urgent':
      return { label: 'Urgent', tone: 'error', rank: 4 };
    case 'high':
      return { label: 'High', tone: 'warn', rank: 3 };
    case 'medium':
      return { label: 'Medium', tone: 'accent', rank: 2 };
    case 'low':
    default:
      return { label: 'Low', tone: 'neutral', rank: 1 };
  }
}

export function getCustomerMatchMeta(status: CompletedInteraction['correlation']['status']): {
  label: string;
  tone: 'ok' | 'warn' | 'error';
  explanation: string;
} {
  switch (status) {
    case 'matched_verified_id':
      return {
        label: 'Customer record matched',
        tone: 'ok',
        explanation: 'Matched using a verified customer or account reference.',
      };
    case 'ambiguous_multiple_matches':
      return {
        label: 'Multiple matches — review needed',
        tone: 'error',
        explanation:
          'More than one customer has this name. Confirm the right customer record before taking action.',
      };
    case 'unmatched_external_id':
    case 'pending_correlation':
    default:
      return {
        label: 'Customer record not matched',
        tone: 'warn',
        explanation:
          'No verified customer reference was found. Confirm the customer details before syncing.',
      };
  }
}

export function getSourceSupportMeta(c: FactClassification): {
  label: string;
  tone: 'ok' | 'accent' | 'warn' | 'neutral';
  isAiInterpretation: boolean;
} {
  switch (c) {
    case 'customer_stated':
      return { label: 'Stated by customer', tone: 'ok', isAiInterpretation: false };
    case 'agent_stated':
      return { label: 'Stated by team member', tone: 'neutral', isAiInterpretation: false };
    case 'verified_external_system':
    case 'crm_verified':
    case 'erp_verified':
      return { label: 'Verified business record', tone: 'accent', isAiInterpretation: false };
    case 'policy_rule':
      return { label: 'Approved business rule', tone: 'accent', isAiInterpretation: false };
    case 'ai_inferred':
      return { label: 'AI interpretation', tone: 'warn', isAiInterpretation: true };
    case 'human_review_required':
    case 'inferred_needs_confirmation':
    default:
      return { label: 'Needs team confirmation', tone: 'warn', isAiInterpretation: true };
  }
}

export function getActionStatusMeta(action: ProposedAction): {
  label: string;
  tone: 'ok' | 'warn' | 'error' | 'accent' | 'neutral';
} {
  if (action.status === 'executed') {
    return {
      label: action.isSandboxTarget ? 'Sent to sandbox' : 'Completed',
      tone: 'ok',
    };
  }
  if (action.status === 'approved') {
    return { label: 'Approved — ready to send', tone: 'accent' };
  }
  if (action.status === 'rejected') {
    return { label: 'Declined', tone: 'neutral' };
  }
  if (action.status === 'blocked_restricted') {
    return { label: 'Blocked by company rule', tone: 'error' };
  }
  if (action.requiresApproval) {
    return { label: 'Waiting for approval', tone: 'warn' };
  }
  return { label: 'Ready for review', tone: 'accent' };
}

export function getActionDestinationLabel(action: ProposedAction): string {
  switch (action.destinationSystemType) {
    case 'mymark_crm':
      return 'MyMark CRM (Sandbox)';
    case 'mymark_resolveiq':
      return 'MyMark ResolveIQ (Sandbox)';
    case 'sandbox_crm_erp':
      return 'MyMark CRM Sandbox';
    case 'internal':
    default:
      return 'Internal team queue';
  }
}

export function getActionButtonLabel(action: ProposedAction): string {
  if (action.destinationSystemType === 'mymark_crm') {
    return action.requiresApproval ? 'Approve & Send to MyMark CRM' : 'Send to MyMark CRM';
  }
  if (action.destinationSystemType === 'mymark_resolveiq') {
    return action.requiresApproval
      ? 'Approve & Send to MyMark ResolveIQ'
      : 'Send to MyMark ResolveIQ';
  }
  return action.requiresApproval ? 'Approve & Complete' : 'Approve & Route';
}

export function getRuleStatusMeta(status: PolicyApprovalStatus): {
  label: string;
  tone: 'ok' | 'warn' | 'error' | 'neutral';
} {
  switch (status) {
    case 'approved':
      return { label: 'Active', tone: 'ok' };
    case 'draft':
      return { label: 'Draft', tone: 'warn' };
    case 'expired':
      return { label: 'Expired', tone: 'error' };
    case 'superseded':
    default:
      return { label: 'Replaced', tone: 'neutral' };
  }
}

export function getConnectorStatusMeta(status: ConnectorStatus): {
  label: string;
  tone: 'ok' | 'accent' | 'warn' | 'error' | 'neutral';
} {
  switch (status) {
    case 'connected':
      return { label: 'Connected', tone: 'ok' };
    case 'sandbox':
      return { label: 'Sandbox mode', tone: 'accent' };
    case 'configuration_required':
      return { label: 'Setup required', tone: 'warn' };
    case 'connection_failed':
      return { label: 'Connection issue', tone: 'error' };
    case 'not_connected':
    default:
      return { label: 'Not connected', tone: 'neutral' };
  }
}

export function getRoleDisplayName(role: TenantRole | string): string {
  switch (role) {
    case 'tenant_admin':
      return 'Administrator';
    case 'ops_manager':
      return 'Operations Manager';
    case 'approver':
      return 'Approver';
    case 'analyst':
      return 'Business Analyst';
    case 'reviewer':
      return 'Reviewer';
    case 'auditor':
      return 'Read-only Viewer';
    default:
      return role.replace(/_/g, ' ');
  }
}

export function getLanguageDisplayName(code: string): string {
  switch (code.toLowerCase()) {
    case 'en':
      return 'English';
    case 'hi':
      return 'Hindi';
    case 'te':
      return 'Telugu';
    case 'ta':
      return 'Tamil';
    case 'kn':
      return 'Kannada';
    case 'ml':
      return 'Malayalam';
    default:
      return code.toUpperCase();
  }
}

export function getPrimaryConcernSummary(
  interaction: CompletedInteraction,
  analysis?: InteractionAnalysis
): string {
  if (!analysis) {
    return interaction.segments[0]?.redactedText.slice(0, 120) || 'Awaiting analysis';
  }
  if (analysis.painPoints[0]?.text) {
    return analysis.painPoints[0].text;
  }
  if (analysis.explicitRequirements[0]?.text) {
    return analysis.explicitRequirements[0].text;
  }
  return analysis.brief.customerSituation || analysis.brief.executiveSummary;
}
