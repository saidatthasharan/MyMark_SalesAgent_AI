// ============================================================================
// MyMark Customer Intelligence — PostgreSQL-Compatible Enterprise Data Model
// ============================================================================

export type MciModuleId =
  | 'overview'
  | 'accounts'
  | 'interactions'
  | 'issues'
  | 'commitments'
  | 'health'
  | 'insights'
  | 'config'
  | 'audit';

export type IndustryName =
  | 'Healthcare & HealthTech'
  | 'Enterprise SaaS'
  | 'Manufacturing & Industrial Tech'
  | 'Banking & Financial Services'
  | 'Retail & E-Commerce'
  | 'Logistics & Supply Chain'
  | 'Telecommunications'
  | 'Professional Services';

export type CustomerSegment = 'Enterprise' | 'Mid-Market' | 'Strategic' | 'Growth';

export type RelationshipStatus =
  | 'Onboarding'
  | 'Active'
  | 'Expansion'
  | 'At Risk'
  | 'Executive Review'
  | 'Renewal';

export type InteractionChannel =
  | 'Meeting Transcript'
  | 'Call Transcript'
  | 'Support Conversation'
  | 'Email'
  | 'Chat Conversation'
  | 'Manual Note';

export type SentimentLabel = 'Positive' | 'Neutral' | 'Mixed' | 'Negative';

export type UrgencyLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type IssueWorkflowStatus =
  | 'New'
  | 'Acknowledged'
  | 'In Progress'
  | 'Pending Customer'
  | 'Escalated'
  | 'Resolved'
  | 'Closed';

export type IssueSeverity = 'Low' | 'Medium' | 'High' | 'Critical';

export type CommitmentStatus = 'Open' | 'In Progress' | 'Overdue' | 'Completed' | 'Cancelled';

export type HealthCategory = 'Healthy' | 'Watchlist' | 'At Risk';

export type UserRole =
  | 'Organization Admin'
  | 'Executive Sponsor'
  | 'Account Director'
  | 'Customer Success Manager'
  | 'Support Lead'
  | 'Operations Analyst';

export interface TerminologyConfig {
  accountSingular: string;
  accountPlural: string;
  issueSingular: string;
  issuePlural: string;
  commitmentSingular: string;
  commitmentPlural: string;
  interactionSingular: string;
  interactionPlural: string;
}

export interface HealthScoreWeights {
  interactionSentiment: number;
  openIssueSeverity: number;
  resolutionPerformance: number;
  overdueCommitments: number;
  engagementFrequency: number;
  unresolvedRequirements: number;
}

export interface RolePermissionConfig {
  role: UserRole;
  canManageAccounts: boolean;
  canAnalyzeInteractions: boolean;
  canApproveAiActions: boolean;
  canEscalateIssues: boolean;
  canEditConfig: boolean;
  canExportReports: boolean;
}

export interface OrganizationConfig {
  id: string;
  organizationName: string;
  primaryIndustry: IndustryName;
  terminology: TerminologyConfig;
  customerSegments: string[];
  interactionCategories: string[];
  issueCategories: string[];
  priorityDefinitions: UrgencyLevel[];
  lifecycleStages: RelationshipStatus[];
  workflowStatuses: IssueWorkflowStatus[];
  healthWeights: HealthScoreWeights;
  escalationThresholds: {
    healthyMinScore: number;
    watchlistMinScore: number;
    autoFlagOverdueDays: number;
    criticalIssuesForAlert: number;
  };
  notifications: {
    criticalEscalations: boolean;
    overdueCommitments: boolean;
    healthScoreDropAlert: boolean;
    weeklyExecutiveDigest: boolean;
  };
  rolePermissions: RolePermissionConfig[];
  updatedAt: string;
}

export interface TeamUser {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  active: boolean;
}

export interface AccountContact {
  id: string;
  organizationId: string;
  accountId: string;
  name: string;
  title: string;
  email: string;
  phone: string;
  influenceLevel: 'Executive Sponsor' | 'Decision Maker' | 'Operational Champion' | 'Technical Lead';
}

export interface AccountRecord {
  id: string;
  organizationId: string;
  name: string;
  industry: IndustryName;
  segment: string;
  ownerId: string;
  ownerName: string;
  relationshipStatus: RelationshipStatus;
  customerSince: string;
  region: string;
  summary: string;
  baselineHealthHistory: { month: string; score: number }[];
  createdAt: string;
  updatedAt: string;
}

export type EvidenceBasis = 'explicitly_stated' | 'ai_inferred' | 'needs_human_verification';

export interface InsightEvidenceItem {
  id: string;
  claim: string;
  quote: string;
  basis: EvidenceBasis;
  category:
    | 'requirement'
    | 'pain_point'
    | 'commitment'
    | 'escalation'
    | 'risk'
    | 'expansion'
    | 'sentiment';
}

export interface ExtractedIssueProposal {
  proposalId: string;
  title: string;
  description: string;
  category: string;
  priority: UrgencyLevel;
  severity: IssueSeverity;
  evidenceQuote: string;
  basis: EvidenceBasis;
  approvedIssueId?: string;
}

export interface ExtractedCommitmentProposal {
  proposalId: string;
  description: string;
  ownerName: string;
  ownerParty: 'Internal Team' | 'Customer';
  dueDate: string;
  priority: UrgencyLevel;
  evidenceQuote: string;
  basis: EvidenceBasis;
  approvedCommitmentId?: string;
}

export interface InteractionAnalysis {
  analysisEngine: 'gemini' | 'rule_based_fallback';
  modelUsed: string;
  analysedAt: string;
  executiveSummary: string;
  customerIntent: string;
  overallSentiment: SentimentLabel;
  sentimentScore: number; // -100 to +100
  sentimentTrajectory: { phase: string; sentiment: SentimentLabel; score: number; note: string }[];
  keyTopics: string[];
  painPoints: { text: string; basis: EvidenceBasis; evidenceQuote: string }[];
  explicitRequirements: { text: string; basis: EvidenceBasis; evidenceQuote: string }[];
  unresolvedQuestions: string[];
  urgency: UrgencyLevel;
  dissatisfactionIndicators: { text: string; evidenceQuote: string }[];
  escalationSignals: { text: string; evidenceQuote: string }[];
  retentionRiskSignals: { text: string; basis: EvidenceBasis; evidenceQuote: string }[];
  expansionOpportunities: { text: string; basis: EvidenceBasis; evidenceQuote: string }[];
  recommendedNextActions: string[];
  proposedIssues: ExtractedIssueProposal[];
  proposedCommitments: ExtractedCommitmentProposal[];
  evidenceItems: InsightEvidenceItem[];
  promptInjectionDetected: boolean;
  humanReviewed: boolean;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface InteractionRecord {
  id: string;
  organizationId: string;
  accountId: string;
  title: string;
  channel: InteractionChannel;
  category: string;
  occurredAt: string;
  participants: string[];
  ownerId: string;
  ownerName: string;
  sourceFileName?: string;
  rawContent: string;
  analysis: InteractionAnalysis;
  createdAt: string;
  updatedAt: string;
}

export interface IssueTimelineEvent {
  id: string;
  timestamp: string;
  actor: string;
  note: string;
  status?: IssueWorkflowStatus;
}

export interface IssueRecord {
  id: string;
  organizationId: string;
  accountId: string;
  title: string;
  description: string;
  category: string;
  priority: UrgencyLevel;
  severity: IssueSeverity;
  ownerId: string;
  ownerName: string;
  reportedDate: string;
  targetResolutionDate: string;
  status: IssueWorkflowStatus;
  rootCause: string;
  resolutionNotes: string;
  linkedInteractionIds: string[];
  timeline: IssueTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface CommitmentRecord {
  id: string;
  organizationId: string;
  accountId: string;
  sourceInteractionId?: string;
  description: string;
  ownerName: string;
  ownerParty: 'Internal Team' | 'Customer';
  dueDate: string;
  priority: UrgencyLevel;
  status: CommitmentStatus;
  evidence: string;
  completionNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface HealthFactorBreakdown {
  key: keyof HealthScoreWeights;
  label: string;
  weightPct: number;
  rawScore: number; // 0-100
  weightedContribution: number;
  explanation: string;
}

export interface AccountHealthSnapshot {
  accountId: string;
  overallScore: number; // 0-100
  category: HealthCategory;
  trendDelta: number;
  factors: HealthFactorBreakdown[];
  history: { month: string; score: number }[];
  observedRiskSignals: string[];
  riskExplanation: string;
  recommendedNextBestAction: string;
  methodologyNote: string;
  calculatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'Account' | 'Interaction' | 'Issue' | 'Commitment' | 'Configuration' | 'Workspace';
  entityId: string;
  summary: string;
}

export interface WorkspaceNotification {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  detail: string;
  module: MciModuleId;
  entityId?: string;
  timestamp: string;
}

export interface MciWorkspacePayload {
  workspaceLabel: string;
  geminiConfigured: boolean;
  config: OrganizationConfig;
  currentUser: TeamUser;
  users: TeamUser[];
  accounts: AccountRecord[];
  contacts: AccountContact[];
  interactions: InteractionRecord[];
  issues: IssueRecord[];
  commitments: CommitmentRecord[];
  healthByAccount: Record<string, AccountHealthSnapshot>;
  auditLogs: AuditLogEntry[];
  notifications: WorkspaceNotification[];
}
