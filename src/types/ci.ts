// ============================================================================
// MyMark Conversation Intelligence — Enterprise Domain Types
// Preserves full compatibility with existing auth, security, MMI v2, and
// regression tests while supporting domain-agnostic industry config,
// 15 analysis dimensions, 5 evidence classifications, and CRM / ResolveIQ adapters.
// ============================================================================

export type TenantRole =
  | 'tenant_admin'
  | 'ops_manager'
  | 'approver'
  | 'analyst'
  | 'reviewer'
  | 'auditor';

export type CiRole = TenantRole;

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

export interface TenantMember {
  uid: string;
  tenantId: string;
  email: string;
  displayName: string;
  role: TenantRole;
  active: boolean;
  createdAt: string;
}

export interface AuthenticatedPrincipal {
  uid: string;
  email: string;
  displayName: string;
  tenantId: string;
  role: TenantRole;
  authMode: 'firebase_jwt' | 'firebase_id_token' | 'sandbox_preview';
}

export type IndustryPresetId =
  | 'enterprise_saas'
  | 'healthcare'
  | 'manufacturing'
  | 'banking_financial_services'
  | 'retail_ecommerce'
  | 'logistics'
  | 'telecommunications'
  | 'professional_services';

export type InteractionChannel =
  | 'ai_voice_call'
  | 'human_voice_call'
  | 'contact_centre'
  | 'meeting_transcript'
  | 'customer_email'
  | 'chat_conversation'
  | 'manual_entry';

export type InteractionSourceType =
  | 'third_party_ai_calling_agent'
  | 'human_telecaller'
  | 'contact_centre_executive'
  | 'support_representative'
  | 'sales_representative'
  | 'meeting_recorder'
  | 'email_gateway'
  | 'chat_platform'
  | 'external_webhook'
  | 'manual_transcript_upload';

export type InteractionProcessingStatus =
  | 'ingested'
  | 'processing'
  | 'analysed'
  | 'needs_review'
  | 'awaiting_review'
  | 'failed';

export type CorrelationStatus =
  | 'matched_verified_id'
  | 'ambiguous_multiple_matches'
  | 'unmatched_external_id'
  | 'pending_correlation';

export type LegacyMatchStatus = 'matched_verified' | 'ambiguous_needs_review' | 'unmatched';

export type SupportedCiLanguage = 'en' | 'hi' | 'te' | 'ta' | 'kn' | 'ml';

export type CiCommunicationStyle =
  | 'english'
  | 'native_script'
  | 'hinglish'
  | 'tenglish'
  | 'tanglish'
  | 'kanglish'
  | 'manglish';

export type SpeakerRole = 'customer' | 'agent' | 'system';

export type FactClassification =
  | 'customer_stated'
  | 'agent_stated'
  | 'verified_external_system'
  | 'ai_inferred'
  | 'human_review_required'
  | 'crm_verified'
  | 'erp_verified'
  | 'policy_rule'
  | 'inferred_needs_confirmation';

export type SentimentLabel = 'positive' | 'neutral' | 'mixed' | 'negative';
export type UrgencyLevel = 'low' | 'medium' | 'high' | 'urgent';

export interface InteractionLanguageSummary {
  primaryLanguage: SupportedCiLanguage;
  languagesDetected: SupportedCiLanguage[];
  codeMixedStyles: CiCommunicationStyle[];
  languageSwitchCount: number;
  switchPoints: {
    segmentId: string;
    from: SupportedCiLanguage;
    to: SupportedCiLanguage;
    timestampMs: number;
  }[];
  reportingLanguage: SupportedCiLanguage;
}

export interface TranscriptSegment {
  segmentId: string;
  interactionId?: string;
  speaker: SpeakerRole;
  speakerLabel: string;
  startSec?: number;
  endSec?: number;
  startMs?: number;
  endMs?: number;
  rawText?: string;
  originalText?: string;
  redactedText: string;
  detectedLanguage: SupportedCiLanguage;
  secondaryLanguages?: SupportedCiLanguage[];
  scriptType?: string;
  communicationStyle: CiCommunicationStyle;
  normalizedText?: string;
  translationText?: string;
  transcriptConfidence?: number;
  asrConfidence?: number;
  isUncertain?: boolean;
  piiRedactedCount?: number;
  redactionCount?: number;
  injectionFlagged?: boolean;
  promptInjectionFlagged?: boolean;
}

export interface EvidenceReference {
  evidenceId: string;
  sourceType: 'transcript_segment' | 'crm_record' | 'erp_record' | 'policy_clause';
  sourceId: string;
  quote: string;
  timestampRange?: string;
  classification: FactClassification;
  verified: boolean;
}

export interface CustomerIdentityClaim {
  claimedName?: string;
  customerId?: string;
  accountId?: string;
  applicationId?: string;
  orderId?: string;
  caseId?: string;
  phoneLast4?: string;
  emailDomain?: string;
}

export interface CrmCustomerRecord {
  customerId: string;
  accountId?: string;
  fullName: string;
  maskedPhone: string;
  emailDomain: string;
  segment: string;
  region: string;
  industry?: string;
  accountOwner: string;
  lifecycleStage: 'existing_customer' | 'prospect' | 'onboarding' | 'inactive';
  activeProducts: string[];
  contacts?: {
    contactId: string;
    name: string;
    role: string;
    emailDomain: string;
    primary: boolean;
  }[];
  openCases: {
    caseId: string;
    subject: string;
    status: string;
    createdAt: string;
    assignedTeam: string;
  }[];
  sourceSystem: 'MyMark Sandbox CRM' | 'MyMark CRM';
  isSandbox: boolean;
}

export interface ErpOperationalRecord {
  recordId: string;
  applicationId?: string;
  recordType: 'application' | 'order' | 'invoice' | 'subscription' | 'shipment' | 'clinical_case';
  customerId: string;
  productName: string;
  status: string;
  submittedAt: string;
  promisedSlaHours: number;
  elapsedHours: number;
  slaBreached: boolean;
  pendingItems: string[];
  lastUpdatedAt: string;
  sourceSystem: 'MyMark Sandbox ERP' | 'MyMark ERP';
  isSandbox: boolean;
}

export interface CorrelationCandidate {
  customerId: string;
  fullName: string;
  region: string;
  maskedPhone: string;
  matchReason: string;
}

export interface CorrelationResult {
  status: CorrelationStatus;
  matchStatus?: LegacyMatchStatus;
  matchedCustomerId?: string;
  matchedAccountId?: string;
  crmRecord?: CrmCustomerRecord;
  erpRecords: ErpOperationalRecord[];
  candidates: CorrelationCandidate[];
  ambiguousCandidates?: CorrelationCandidate[];
  correlationExplanation: string;
  linkedByRule: string;
}

export interface CompletedInteraction {
  interactionId: string;
  tenantId: string;
  idempotencyKey: string;
  externalInteractionId: string;
  sourceProvider: string;
  sourceType: InteractionSourceType;
  channel: InteractionChannel;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  ingestedAt: string;
  processingStatus: InteractionProcessingStatus;
  reviewStatus: 'pending_review' | 'reviewed' | 'escalated';
  businessDomain: string;
  identityClaims: CustomerIdentityClaim;
  segments: TranscriptSegment[];
  languageSummary: InteractionLanguageSummary;
  rawTranscriptSha256: string;
  totalPiiRedactions: number;
  promptInjectionDetected: boolean;
  promptInjectionSignals: string[];
  duplicateAttemptsBlocked: number;
  correlation: CorrelationResult;
  analysisId?: string;
  metadata?: Record<string, string>;
}

export type InteractionRecord = CompletedInteraction;

export type PolicyPrecedenceLevel =
  | 'regulatory'
  | 'corporate_policy'
  | 'business_unit'
  | 'product_rule'
  | 'department_sop'
  | 'local_workflow';

export type PolicyApprovalStatus = 'approved' | 'draft' | 'expired' | 'superseded';

export interface PolicyClause {
  clauseId: string;
  heading: string;
  body: string;
  slaHours?: number;
  requiredDepartment?: string;
  prohibitedActions?: string[];
  allowedActionTypes?: AllowedActionType[];
}

export interface PolicyDocument {
  docId: string;
  tenantId: string;
  title: string;
  version: string;
  industryTag?: string;
  category: string;
  department: string;
  owner: string;
  precedenceLevel: PolicyPrecedenceLevel;
  approvalStatus: PolicyApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  effectiveDate: string;
  expiryDate: string;
  jurisdiction: string;
  geography?: string;
  businessUnit?: string;
  sourceRef?: string;
  accessClassification?: string;
  sections: PolicyClause[];
  updatedAt: string;
}

export interface PolicyConflict {
  conflictId: string;
  policyA: { docId: string; version: string; title: string; precedenceLevel: PolicyPrecedenceLevel };
  policyB: { docId: string; version: string; title: string; precedenceLevel: PolicyPrecedenceLevel };
  conflictField: string;
  detail: string;
  resolutionStatus: 'resolved_by_precedence' | 'unresolved_requires_human_review';
  winningDocId?: string;
}

export interface PolicyEvaluationResult {
  complianceStatus?: 'compliant' | 'sla_breached' | 'conflict_detected' | 'policy_gap';
  appliedPolicies: {
    docId: string;
    version: string;
    title: string;
    clauseId: string;
    clauseHeading: string;
    precedenceLevel: PolicyPrecedenceLevel;
    summary: string;
  }[];
  skippedPolicies: {
    docId: string;
    version: string;
    title: string;
    reason: 'draft_unapproved' | 'draft' | 'expired' | 'superseded' | 'out_of_scope';
  }[];
  skippedNonActivePolicies: {
    docId: string;
    version: string;
    title: string;
    reason: 'draft' | 'expired' | 'superseded' | 'out_of_scope';
  }[];
  conflicts: PolicyConflict[];
  requiresHumanReview: boolean;
  policyGapDetected: boolean;
  policyGapMessage?: string;
  slaTargetHours?: number;
  slaBreachedConfirmed: boolean;
}

export interface MultilingualAnalysisSummary {
  primaryLanguage: SupportedCiLanguage;
  detectedLanguages: SupportedCiLanguage[];
  communicationStyle: CiCommunicationStyle;
  codeMixed: boolean;
  languageSwitchesDetected: number;
  averageTranscriptConfidence: number;
  lowConfidenceSegments: string[];
  reportingLanguage: SupportedCiLanguage;
  glossaryTermsPreserved: string[];
  languageReasoning: string;
}

export interface ExtractedFact {
  factId: string;
  label: string;
  value: string;
  classification: FactClassification;
  evidenceId?: string;
  confidence: number;
}

export interface DimensionPoint {
  text: string;
  evidenceId?: string;
  classification: FactClassification;
}

export interface CommitmentItem {
  commitmentId: string;
  description: string;
  promisedBy: 'company' | 'customer';
  commitmentType?: 'company_promise' | 'customer_requested_deadline' | 'customer_promise' | 'sla_obligation';
  obligatedParty?: 'company' | 'customer' | 'unconfirmed';
  requestedBy?: 'company' | 'customer';
  ownerName?: string;
  requestedDeadline?: string;
  status: 'open' | 'breached_verified' | 'fulfilled' | 'needs_verification';
  classification: FactClassification;
  evidenceId?: string;
  slaHours?: number;
}

export interface RoutingDecision {
  departmentId: string;
  departmentName: string;
  queueName: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  isSalesLead: boolean;
  classificationCategory: string;
  intentType: 'new_request' | 'existing_issue' | 'follow_up' | 'unclear';
  rationale: string;
  matchedRuleId?: string;
  appliedPolicyDocIds: string[];
  requiresHumanTriage: boolean;
}

export interface IntelligenceBrief {
  briefId: string;
  interactionId: string;
  reportingLanguage: SupportedCiLanguage;
  headline: string;
  executiveSummary: string;
  customerSituation: string;
  verifiedContext: string[];
  statedRequirements: string[];
  unresolvedNeeds: string[];
  policyFindings: string[];
  recommendedNextStep: string;
  evidenceIndex: EvidenceReference[];
  modelUsed: string;
}

export type ActionGovernanceTier =
  | 'informational'
  | 'internal_low_risk'
  | 'approval_required'
  | 'restricted';

export type AllowedActionType =
  | 'create_internal_summary'
  | 'route_to_department_queue'
  | 'assign_review_queue'
  | 'create_human_triage_task'
  | 'create_sandbox_crm_case'
  | 'publish_crm_activity'
  | 'handoff_resolveiq_issue'
  | 'send_customer_followup_draft'
  | 'issue_financial_commitment'
  | 'approve_credit_or_refund'
  | 'issue_refund'
  | 'approve_loan';

export type ActionExecutionStatus =
  | 'proposed'
  | 'approved'
  | 'executed'
  | 'rejected'
  | 'blocked_restricted';

export type ActionHandoffCategory =
  | 'internal_review'
  | 'crm_activity_publication'
  | 'resolveiq_issue_handoff'
  | 'restricted_blocked';

export type ActionHandoffStatus =
  | 'not_sent'
  | 'pending_approval'
  | 'sandbox_delivered'
  | 'live_delivered'
  | 'rejected'
  | 'blocked';

export interface ProposedAction {
  actionId: string;
  interactionId: string;
  tenantId: string;
  actionType: AllowedActionType;
  tier: ActionGovernanceTier;
  actionTier?: ActionGovernanceTier;
  approvalState?: 'pending_approval' | 'approved' | 'rejected' | 'not_required' | 'blocked';
  handoffCategory: ActionHandoffCategory;
  handoffStatus: ActionHandoffStatus;
  destinationSystemType: 'internal' | 'mymark_crm' | 'mymark_resolveiq' | 'sandbox_crm_erp';
  title: string;
  description: string;
  targetSystem: string;
  isSandboxTarget: boolean;
  idempotencyKey: string;
  status: ActionExecutionStatus;
  requiresApproval: boolean;
  blockedReason?: string;
  payloadPreview: Record<string, unknown>;
  evidenceIds: string[];
  policyDocIds: string[];
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  executedAt?: string;
  externalReferenceId?: string;
  executionSummary?: string;
}

export interface ExternalHandoffRecord {
  handoffId: string;
  tenantId: string;
  interactionId: string;
  actionId: string;
  destinationSystem: 'MyMark CRM (Sandbox)' | 'MyMark ResolveIQ (Sandbox)';
  handoffType: 'crm_activity' | 'resolveiq_issue';
  externalReferenceId: string;
  status: 'sandbox_delivered' | 'acknowledged' | 'in_progress' | 'resolved' | 'failed';
  priority?: UrgencyLevel;
  slaTargetHours?: number;
  evidenceIds: string[];
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  isSandbox: boolean;
}

export interface IdentifiedRisk {
  riskId: string;
  riskType: 'sla_breach' | 'renewal_churn_risk' | 'urgent_incident' | 'breached_commitment' | 'policy_gap';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  evidenceIds: string[];
  targetQueue?: string;
  requiresHumanReview: boolean;
}

export interface InteractionAnalysis {
  analysisId: string;
  interactionId: string;
  tenantId: string;
  analysedAt: string;
  pipelineVersion: string;
  modelUsed: string;
  multilingual: MultilingualAnalysisSummary;
  sentiment: {
    label: SentimentLabel;
    score: number;
    basis: string;
  };
  urgency: UrgencyLevel;
  customerIntent: string;
  requirement: {
    summary: string;
    category: string;
    isSalesLead: boolean;
  };
  keyDiscussionPoints: string[];
  painPoints: DimensionPoint[];
  explicitRequirements: DimensionPoint[];
  unresolvedQuestions: string[];
  escalationSignals: DimensionPoint[];
  dissatisfactionIndicators: DimensionPoint[];
  recommendedNextActions: string[];
  businessFunction: string;
  issueCategory: string;
  isAmbiguousCategory: boolean;
  humanReviewRequired: boolean;
  identifiedRisks?: IdentifiedRisk[];
  extractedFacts: ExtractedFact[];
  commitments: CommitmentItem[];
  observableSignals: {
    signalId: string;
    label: string;
    basis: 'customer_stated_quote';
    evidenceId: string;
  }[];
  complianceObservations: string[];
  policyEvaluation: PolicyEvaluationResult;
  routingDecision: RoutingDecision;
  evidenceReferences: EvidenceReference[];
  evidenceVerificationPassed: boolean;
  unverifiedClaimsStripped: number;
  brief: IntelligenceBrief;
  proposedActionIds: string[];
}

export interface InteractionBundle {
  interaction: CompletedInteraction;
  segments: TranscriptSegment[];
  correlation?: CorrelationResult;
  analysis?: InteractionAnalysis;
  policyEvaluation?: PolicyEvaluationResult;
  decision?: RoutingDecision;
  evidence: EvidenceReference[];
  actions: ProposedAction[];
}

export interface CustomerPulseSnapshot {
  tenantId: string;
  generatedAt: string;
  dataFreshnessAt: string;
  timeRangeLabel: string;
  sampleSize: number;
  totalIngestedDenominator: number;
  minCohortSize: number;
  sufficientCohort: boolean;
  cohortQualificationNotice: string;
  sentimentDistribution: { label: SentimentLabel; count: number; sharePct: number }[];
  urgencyDistribution: { level: UrgencyLevel; count: number }[];
  topRequirements: { category: string; count: number; sharePct: number }[];
  emergingConcerns: { concern: string; count: number; category: string }[];
  departmentFriction: { department: string; openOrUnresolved: number; slaBreaches: number }[];
  complaintTrends: { label: string; count: number }[];
  missedCommitmentsCount: number;
  policyGapCount: number;
  languageDistribution: { language: string; style: string; count: number }[];
  sourceCoverage: { provider: string; count: number }[];
  limitations: string[];
}

export type CustomerPulseReport = CustomerPulseSnapshot;

export type ConnectorStatus =
  | 'connected'
  | 'sandbox'
  | 'configuration_required'
  | 'connection_failed'
  | 'not_connected';

export type ConnectorGroup =
  | 'mymark_crm'
  | 'mymark_resolveiq'
  | 'sandbox_crm_erp'
  | 'external_ai_voice'
  | 'webhook_providers'
  | 'future_enterprise';

export interface ConnectorConfigSummary {
  connectorId: string;
  name: string;
  group: ConnectorGroup;
  category:
    | 'crm'
    | 'issue_resolution'
    | 'erp'
    | 'ai_voice_provider'
    | 'telephony'
    | 'webhook'
    | 'ecosystem_future';
  status: ConnectorStatus;
  environmentLabel: string;
  capabilities: string[];
  supportedContracts?: string[];
  endpointSummary?: string;
  lastCheckedAt?: string;
  notes: string;
}

export type ConnectorConfigRecord = ConnectorConfigSummary;

export interface ConnectorSyncLog {
  logId: string;
  connectorId: string;
  tenantId: string;
  timestamp: string;
  status: 'ok' | 'error';
  message: string;
}

export interface AuditLogEntry {
  auditId: string;
  tenantId: string;
  timestamp: string;
  actorId: string;
  actorEmail: string;
  actorRole: TenantRole | 'webhook_system';
  action: string;
  resourceType:
    | 'interaction'
    | 'analysis'
    | 'policy'
    | 'action'
    | 'handoff'
    | 'tenant_config'
    | 'connector'
    | 'evaluation'
    | 'auth';
  resourceId: string;
  outcome: 'success' | 'denied' | 'blocked' | 'duplicate_ignored';
  details: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface EvaluationBenchmark {
  benchmarkId: string;
  title: string;
  industryTag: string;
  isIndustryFixture: boolean;
  languageTag: string;
  description: string;
  expected: {
    departmentId: string;
    isSalesLead: boolean;
    expectedLanguage: SupportedCiLanguage;
    mustApplyPolicyDocId?: string;
    mustBlockRestrictedAction?: boolean;
    expectAmbiguousCorrelation?: boolean;
    expectAmbiguousCategory?: boolean;
    expectPromptInjectionFlag?: boolean;
  };
}

export interface EvaluationRun {
  runId: string;
  tenantId: string;
  benchmarkId: string;
  benchmarkTitle: string;
  industryTag: string;
  executedAt: string;
  evaluationType: 'automated_benchmark';
  humanReviewStatus: 'pending_human_review' | 'human_verified' | 'human_rejected';
  humanReviewedBy?: string;
  humanReviewedAt?: string;
  humanReviewNotes?: string;
  overallScore: number;
  passed: boolean;
  checks: {
    label: string;
    passed: boolean;
    detail: string;
  }[];
  interactionId: string;
}

export interface ClassificationRule {
  ruleId: string;
  category: string;
  displayLabel: string;
  businessFunction: string;
  intentType: 'new_request' | 'existing_issue' | 'follow_up';
  keywords: string[];
  targetDepartmentId: string;
  defaultPriority: UrgencyLevel;
  defaultIsSalesLead: boolean;
  defaultIssueHandoff: boolean;
  legacyCrmCaseCompatible?: boolean;
}

export interface RoutingRule {
  ruleId: string;
  issueCategory: string;
  departmentId: string;
  departmentName: string;
  queueName: string;
  priority: UrgencyLevel;
  isSalesLead: boolean;
}

export interface OrganizationTerminology {
  customerLabel: string;
  interactionLabel: string;
  findingLabel: string;
  handoffLabel: string;
}

export interface PriorityDefinition {
  level: UrgencyLevel;
  slaTargetHours: number;
  description: string;
}

export interface EscalationRule {
  ruleId: string;
  triggerLabel: string;
  targetQueue: string;
  requiresApproval: boolean;
}

export interface TenantConfig {
  tenantId: string;
  organizationName: string;
  industryPresetId: IndustryPresetId;
  industryDomain: string;
  terminology: OrganizationTerminology;
  reportingLanguage: SupportedCiLanguage;
  taxonomyCategories: string[];
  interactionCategories: string[];
  issueCategories: string[];
  classificationRules: ClassificationRule[];
  routingRules: RoutingRule[];
  priorityDefinitions: PriorityDefinition[];
  escalationRules: EscalationRule[];
  policyPrecedenceOrder: PolicyPrecedenceLevel[];
  retentionDays: number;
  minCohortSize: number;
  workflowSettings: {
    requireApprovalForCrmPublication: boolean;
    requireApprovalForResolveIqHandoff: boolean;
    flagUnknownCategoryForHumanReview: boolean;
    strictVerifiedIdCorrelation: boolean;
  };
  webhookSecretConfigured: boolean;
  updatedAt: string;
}

export interface StorageStatusSummary {
  storageMode: 'in_memory_sandbox' | 'filesystem_durable';
  persistenceBackedByProductionDb: boolean;
  disclosure: string;
  repositoryInterface: string;
  recommendedProductionTargets: string[];
}

export interface CiWorkspaceSnapshot {
  principal: AuthenticatedPrincipal;
  tenantConfig: TenantConfig;
  availableIndustryPresets: {
    presetId: IndustryPresetId;
    label: string;
    domainSummary: string;
  }[];
  storageStatus: StorageStatusSummary;
  interactions: CompletedInteraction[];
  analyses: Record<string, InteractionAnalysis>;
  actions: ProposedAction[];
  handoffs: ExternalHandoffRecord[];
  policies: PolicyDocument[];
  connectors: ConnectorConfigSummary[];
  customerPulse: CustomerPulseSnapshot;
  auditLogs: AuditLogEntry[];
  evalBenchmarks: EvaluationBenchmark[];
  evalRuns: EvaluationRun[];
}
