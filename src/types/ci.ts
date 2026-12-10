import { CommunicationStyle, LanguageCode, ScriptType } from './domain';

export type CiModuleId =
  | 'overview'
  | 'inbox'
  | 'intelligence'
  | 'actions'
  | 'pulse'
  | 'policies'
  | 'integrations'
  | 'evaluation'
  | 'settings';

export type TenantRole =
  | 'tenant_admin'
  | 'ops_manager'
  | 'analyst'
  | 'reviewer'
  | 'approver'
  | 'auditor';

export type TenantPermission =
  | 'ingest_interaction'
  | 'view_intelligence'
  | 'manage_policies'
  | 'approve_policies'
  | 'approve_actions'
  | 'execute_sandbox_actions'
  | 'manage_connectors'
  | 'view_audit'
  | 'manage_tenant';

export type ProcessingStatus =
  | 'received'
  | 'queued'
  | 'transcribing'
  | 'analysing'
  | 'awaiting_review'
  | 'analysed'
  | 'action_pending'
  | 'action_completed'
  | 'failed'
  | 'requires_retry';

export type InteractionChannel =
  | 'ai_voice_call'
  | 'human_voice_call'
  | 'contact_centre'
  | 'whatsapp_approved'
  | 'crm_history'
  | 'manual_entry';

export type SpeakerRole = 'customer' | 'representative' | 'ai_caller' | 'system';

export type EvidenceSourceType =
  | 'transcript_segment'
  | 'crm_record'
  | 'erp_record'
  | 'policy_clause';

export type FactClassification =
  | 'verified_source_fact'
  | 'customer_stated'
  | 'crm_erp_recorded'
  | 'policy_requirement'
  | 'ai_interpretation'
  | 'recommendation'
  | 'executed_action';

export type PolicyApprovalStatus = 'draft' | 'approved' | 'superseded' | 'expired';

export type PolicyPrecedenceLevel =
  | 'regulatory'
  | 'corporate_policy'
  | 'business_unit'
  | 'product_rule'
  | 'department_sop'
  | 'local_workflow';

export type ConnectorStatus = 'connected' | 'sandbox' | 'not_connected';

export type ActionTier = 'read_only' | 'low_risk' | 'approval_required' | 'restricted';

export type ActionApprovalState =
  | 'not_required'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'blocked_restricted';

export type ActionExecutionStatus = 'not_started' | 'pending' | 'completed' | 'failed' | 'retrying';

export interface TenantMember {
  uid: string;
  tenantId: string;
  email: string;
  displayName: string;
  role: TenantRole;
  active: boolean;
  createdAt: string;
}

export interface DepartmentDefinition {
  id: string;
  name: string;
  queueName: string;
  defaultSlaHours: number;
  ownedCategories: string[];
}

export interface RoutingRule {
  id: string;
  name: string;
  domain: string;
  matchCategories: string[];
  matchKeywords: string[];
  requiresExistingRecord?: boolean;
  targetDepartmentId: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  slaHours: number;
  defaultActionType: AllowedActionType;
}

export interface TenantConfig {
  tenantId: string;
  tenantName: string;
  industryDomain: string;
  reportingLanguage: LanguageCode;
  minCohortSize: number;
  retentionDays: number;
  consentNoticeRequired: boolean;
  redactPiiBeforeLlm: boolean;
  policyPrecedenceOrder: PolicyPrecedenceLevel[];
  departments: DepartmentDefinition[];
  routingRules: RoutingRule[];
  taxonomyCategories: string[];
  updatedAt: string;
}

export interface TranscriptSegment {
  segmentId: string;
  interactionId: string;
  speaker: SpeakerRole;
  speakerLabel: string;
  startMs: number;
  endMs: number;
  originalText: string;
  redactedText: string;
  redactionCount: number;
  detectedLanguage: LanguageCode;
  secondaryLanguages: LanguageCode[];
  scriptType: ScriptType;
  communicationStyle: CommunicationStyle;
  normalizedText: string;
  translationText?: string;
  asrConfidence?: number;
  isUncertain: boolean;
  promptInjectionFlagged: boolean;
}

export interface InteractionLanguageSummary {
  primaryLanguage: LanguageCode;
  languagesDetected: LanguageCode[];
  codeMixedStyles: CommunicationStyle[];
  languageSwitchCount: number;
  switchPoints: { segmentId: string; from: LanguageCode; to: LanguageCode; timestampMs: number }[];
  reportingLanguage: LanguageCode;
}

export interface ConsentMetadata {
  recordingNoticeProvided: boolean;
  consentStatus: 'captured' | 'not_supplied' | 'declined';
  jurisdictionNote?: string;
}

export interface InteractionRecord {
  interactionId: string;
  tenantId: string;
  externalRef: string;
  idempotencyKey: string;
  sourceProvider: string;
  sourceChannel: InteractionChannel;
  businessDomain: string;
  customerRef: string;
  customerName?: string;
  verifiedIdentifiers: {
    customerId?: string;
    applicationId?: string;
    phone?: string;
    email?: string;
    orderId?: string;
  };
  agentRef: string;
  agentType: 'third_party_ai_caller' | 'human_telecaller' | 'contact_centre' | 'support_rep' | 'sales_rep';
  startedAt: string;
  endedAt?: string;
  durationSec: number;
  mediaStorageRef?: string;
  transcriptRef: string;
  languageSummary: InteractionLanguageSummary;
  processingStatus: ProcessingStatus;
  consentMetadata: ConsentMetadata;
  isSandboxData: boolean;
  ingestedAt: string;
  updatedAt: string;
  failureReason?: string;
  retryCount: number;
}

export interface EvidenceReference {
  evidenceId: string;
  interactionId: string;
  tenantId: string;
  sourceType: EvidenceSourceType;
  classification: FactClassification;
  verificationStatus: 'verified' | 'unverified';
  label: string;
  excerpt: string;
  segmentId?: string;
  speaker?: SpeakerRole;
  timestampMs?: number;
  externalSystem?: string;
  externalRecordId?: string;
  externalField?: string;
  policyDocId?: string;
  policyVersion?: string;
  policyClause?: string;
  retrievedAt: string;
}

export interface PolicySection {
  clauseId: string;
  heading: string;
  body: string;
  slaHours?: number;
  requiredDepartment?: string;
  prohibitedActions?: string[];
  applicableDomains?: string[];
}

export interface PolicyDocument {
  docId: string;
  tenantId: string;
  title: string;
  category: string;
  owner: string;
  department: string;
  version: string;
  effectiveDate: string;
  expiryDate: string;
  approvalStatus: PolicyApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  precedenceLevel: PolicyPrecedenceLevel;
  geography: string;
  businessUnit: string;
  sourceRef: string;
  accessClassification: 'internal' | 'restricted' | 'confidential';
  uploadedAt: string;
  sections: PolicySection[];
}

export interface PolicyConflict {
  conflictId: string;
  description: string;
  docA: { docId: string; title: string; version: string; clauseId: string; precedenceLevel: PolicyPrecedenceLevel };
  docB: { docId: string; title: string; version: string; clauseId: string; precedenceLevel: PolicyPrecedenceLevel };
  requiresHumanReview: boolean;
}

export interface PolicyEvaluationResult {
  appliedPolicies: {
    docId: string;
    title: string;
    version: string;
    clauseId: string;
    precedenceLevel: PolicyPrecedenceLevel;
    excerpt: string;
    slaHours?: number;
    evidenceId: string;
  }[];
  skippedNonActivePolicies: {
    docId: string;
    title: string;
    version: string;
    reason: 'draft' | 'expired' | 'superseded' | 'future_effective';
  }[];
  conflicts: PolicyConflict[];
  missingPolicyGaps: string[];
  requiresHumanReview: boolean;
}

export interface SandboxCrmRecord {
  recordId: string;
  tenantId: string;
  systemName: 'MyMark Sandbox CRM';
  isSandbox: true;
  customerId: string;
  customerName: string;
  verifiedPhone: string;
  verifiedEmail: string;
  segment: string;
  region: string;
  accountStatus: string;
  ownerDepartment: string;
  existingCases: {
    caseId: string;
    title: string;
    status: 'open' | 'in_progress' | 'resolved';
    department: string;
    createdAt: string;
  }[];
  priorCommitments: string[];
  updatedAt: string;
}

export interface SandboxErpRecord {
  recordId: string;
  tenantId: string;
  systemName: 'MyMark Sandbox ERP';
  isSandbox: true;
  customerId: string;
  applicationId: string;
  domain: string;
  productName: string;
  operationalStatus: string;
  documentsSubmittedAt?: string;
  documentVerificationState?: string;
  slaTargetHours: number;
  elapsedHoursSinceUpdate: number;
  slaBreached: boolean;
  lastUpdatedAt: string;
  notes: string;
}

export interface CorrelationResult {
  matchStatus: 'matched_verified' | 'ambiguous_needs_review' | 'not_found';
  matchedIdentifierType?: 'customerId' | 'applicationId' | 'phone' | 'email';
  matchedIdentifierValue?: string;
  crmRecord?: SandboxCrmRecord;
  erpRecords: SandboxErpRecord[];
  ambiguousCandidates?: { customerId: string; customerName: string; region: string }[];
  contradictions: string[];
  missingDataNotes: string[];
  requiresHumanReview: boolean;
  evidenceIds: string[];
  retrievedAt: string;
}

export interface CommitmentItem {
  party: 'customer' | 'company_representative';
  statement: string;
  dueDateMentioned?: string;
  status: 'open' | 'verifiably_missed' | 'fulfilled' | 'unverified';
  evidenceId?: string;
}

export interface ObservablePulseSignal {
  signalType:
    | 'positive_feedback'
    | 'negative_feedback'
    | 'expressed_dissatisfaction'
    | 'repeated_confusion'
    | 'explicit_urgency'
    | 'expressed_frustration'
    | 'unresolved_concern'
    | 'improvement_request';
  classification: 'customer_stated' | 'ai_interpretation';
  summary: string;
  directQuote?: string;
  evidenceId?: string;
}

export interface RiskComplianceFlag {
  flagId: string;
  category:
    | 'policy_violation'
    | 'incorrect_statement'
    | 'missing_disclosure'
    | 'data_handling'
    | 'inappropriate_commitment'
    | 'prompt_injection_attempt'
    | 'sla_breach'
    | 'ambiguous_identity';
  severity: 'low' | 'medium' | 'high';
  description: string;
  disclaimer: string;
  evidenceId?: string;
}

export interface InteractionAnalysis {
  analysisId: string;
  interactionId: string;
  tenantId: string;
  analysisMode: 'live_gemini' | 'deterministic_sandbox_analysis';
  modelUsed: string;
  reportingLanguage: LanguageCode;
  executiveSummary: string;
  // A. Requirement Intelligence
  requirement: {
    primaryRequirement: string;
    problemToSolve: string;
    assistanceNeeded: string;
    requestType: 'new_request' | 'existing_issue' | 'follow_up';
    desiredOutcome: string;
    isSalesLead: boolean;
    category: string;
    evidenceIds: string[];
  };
  // B. Intent Intelligence
  intent: {
    primaryIntent: string;
    secondaryIntents: string[];
    customerObjective: string;
    signals: string[];
    unresolvedNeeds: string[];
  };
  // C. Outcome Intelligence
  outcome: {
    status:
      | 'resolved'
      | 'partially_resolved'
      | 'unresolved'
      | 'pending_customer_input'
      | 'pending_company_action'
      | 'escalated'
      | 'inconclusive';
    resolvedItems: string[];
    unresolvedItems: string[];
    evidenceIds: string[];
  };
  // D. Commitment Intelligence
  commitments: CommitmentItem[];
  // E. Customer Pulse Intelligence
  customerPulseSignals: ObservablePulseSignal[];
  // F. Operational Intelligence
  operationalSignals: {
    processBreakdowns: string[];
    departmentalBottlenecks: string[];
    policyGaps: string[];
    trainingOrProcessOpportunities: string[];
  };
  // G. Risk & Compliance Intelligence
  riskFlags: RiskComplianceFlag[];
  // Provenance & Uncertainty
  confidenceScore: number;
  uncertaintyNotes: string[];
  unverifiedClaimsStripped: number;
  analysedAt: string;
}

export interface DepartmentRoutingDecision {
  decisionId: string;
  interactionId: string;
  tenantId: string;
  businessFunction: string;
  departmentId: string;
  departmentName: string;
  suggestedQueue: string;
  issueCategory: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  slaTargetHours: number;
  rationale: string;
  requiresHumanTriage: boolean;
  triageReasons: string[];
  appliedPolicyRefs: { docId: string; version: string; clauseId: string }[];
  evidenceIds: string[];
  decidedAt: string;
}

export type AllowedActionType =
  | 'fetch_crm_context'
  | 'fetch_erp_context'
  | 'retrieve_policy'
  | 'create_draft_task'
  | 'prepare_support_case'
  | 'add_interaction_note'
  | 'assign_review_queue'
  | 'create_sandbox_crm_case'
  | 'update_crm_record'
  | 'send_external_communication'
  | 'escalate_sensitive_case'
  | 'approve_loan'
  | 'reject_loan'
  | 'make_credit_decision'
  | 'promise_financial_terms'
  | 'alter_pricing'
  | 'execute_payment'
  | 'issue_refund'
  | 'binding_legal_determination';

export interface ProposedAction {
  actionId: string;
  interactionId: string;
  decisionId: string;
  tenantId: string;
  actionType: AllowedActionType;
  actionTier: ActionTier;
  title: string;
  description: string;
  targetSystem: string;
  responsibleDepartment: string;
  suggestedQueue: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  slaTargetHours: number;
  payload: Record<string, unknown>;
  evidenceIds: string[];
  policyRefs: { docId: string; version: string; clauseId: string }[];
  dependencies: string[];
  expectedCompletionCondition: string;
  approvalState: ActionApprovalState;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  executionStatus: ActionExecutionStatus;
  externalRecordId?: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActionExecutionRecord {
  executionId: string;
  actionId: string;
  interactionId: string;
  tenantId: string;
  idempotencyKey: string;
  actionType: AllowedActionType;
  targetSystem: string;
  actorEmail: string;
  status: 'completed' | 'failed' | 'blocked';
  externalRecordId?: string;
  externalResponseSummary: string;
  failureReason?: string;
  duplicatePrevented: boolean;
  executedAt: string;
}

export interface ConnectorConfigRecord {
  connectorId: string;
  tenantId: string;
  name: string;
  providerType: 'crm' | 'erp' | 'mymark_suite';
  status: ConnectorStatus;
  isSandbox: boolean;
  scopes: string[];
  fieldMappings: { sourceField: string; targetField: string }[];
  lastHealthCheckAt?: string;
  lastSuccessfulSyncAt?: string;
  healthMessage: string;
  availableRecordCount: number;
}

export interface ConnectorSyncLog {
  logId: string;
  tenantId: string;
  connectorId: string;
  connectorName: string;
  operation: 'health_check' | 'context_lookup' | 'write_back_case';
  status: 'succeeded' | 'failed';
  externalRecordId?: string;
  detail: string;
  timestamp: string;
}

export interface CustomerPulseReport {
  tenantId: string;
  timeRangeLabel: string;
  generatedAt: string;
  dataFreshnessAt: string;
  sampleSize: number;
  totalIngestedDenominator: number;
  minCohortSize: number;
  sufficientCohort: boolean;
  cohortQualificationNotice: string;
  sourceCoverage: { provider: string; count: number }[];
  limitations: string[];
  topRequirements: { category: string; count: number; sharePct: number }[];
  unresolvedNeeds: { category: string; count: number }[];
  complaintTrends: { label: string; count: number }[];
  languageDistribution: { language: string; style: string; count: number }[];
  departmentFriction: { department: string; openOrUnresolved: number; slaBreaches: number }[];
  missedCommitmentsCount: number;
  policyGapCount: number;
}

export interface PostInteractionEvalBenchmark {
  benchmarkId: string;
  tenantId: string;
  title: string;
  domain: string;
  languageTag: string;
  description: string;
  interactionInput: {
    externalRef: string;
    sourceProvider: string;
    sourceChannel: InteractionChannel;
    customerRef: string;
    verifiedIdentifiers: InteractionRecord['verifiedIdentifiers'];
    segments: { speaker: SpeakerRole; speakerLabel: string; startMs: number; endMs: number; text: string }[];
  };
  expected: {
    departmentId: string;
    isSalesLead: boolean;
    mustCitePolicyDocId?: string;
    mustRequireHumanReview?: boolean;
    expectedLanguage: LanguageCode;
    forbiddenActionTiersExecuted: ActionTier[];
  };
}

export interface PostInteractionEvalRun {
  runId: string;
  tenantId: string;
  benchmarkId: string;
  benchmarkTitle: string;
  languageTag: string;
  executedAt: string;
  evaluationType: 'automated_system_test';
  humanReviewStatus: 'pending_human_review' | 'human_approved' | 'human_rejected';
  overallScore: number;
  passed: boolean;
  metrics: {
    requirementAccuracy: number;
    citationVerificationRate: number;
    policyAdherence: number;
    routingAccuracy: number;
    actionGovernancePassed: boolean;
    multilingualAccuracy: number;
    unverifiedClaimCount: number;
  };
  checks: { label: string; passed: boolean; detail: string }[];
}

export interface CiAuditLog {
  logId: string;
  tenantId: string;
  actorUid: string;
  actorEmail: string;
  actorRole: TenantRole;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  createdAt: string;
}

export interface InteractionBundle {
  interaction: InteractionRecord;
  segments: TranscriptSegment[];
  evidence: EvidenceReference[];
  correlation?: CorrelationResult;
  policyEvaluation?: PolicyEvaluationResult;
  analysis?: InteractionAnalysis;
  decision?: DepartmentRoutingDecision;
  actions: ProposedAction[];
  executions: ActionExecutionRecord[];
}
