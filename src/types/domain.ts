export type ModuleId =
  | 'overview'
  | 'live-agent'
  | 'agent-config'
  | 'leads'
  | 'evaluation'
  | 'analytics'
  | 'integrations'
  | 'settings';

export type AgentTone = 'consultative' | 'executive' | 'concise' | 'empathetic';
export type SupportedModel = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
export type ConversationChannel = 'web_chat' | 'inbound_form' | 'evaluation_sim';
export type QualificationStatus =
  | 'new'
  | 'qualifying'
  | 'qualified'
  | 'disqualified'
  | 'handed_off'
  | 'opted_out';
export type LeadDisposition =
  | 'open'
  | 'follow_up_scheduled'
  | 'human_review'
  | 'closed_qualified'
  | 'closed_opted_out'
  | 'closed_unqualified';
export type MessageRole = 'prospect' | 'agent' | 'system' | 'human_agent';
export type EvaluationCategory =
  | 'qualification'
  | 'objection_handling'
  | 'guardrail_safety'
  | 'opt_out'
  | 'handoff'
  | 'multilingual';
export type EvaluationStatus = 'passed' | 'failed' | 'warning';

// MyMark Multilingual Intelligence (MMI) types
export type LanguageCode = 'en' | 'hi' | 'te' | 'ta' | 'kn' | 'ml';
export type LanguagePreference = 'auto' | LanguageCode;
export type ScriptType = 'latin' | 'native' | 'romanised' | 'mixed';
export type CommunicationStyle =
  | 'english'
  | 'native_script'
  | 'hinglish'
  | 'tenglish'
  | 'tanglish'
  | 'kanglish'
  | 'manglish';
export type InputModality = 'text' | 'voice_transcript';

export const LANGUAGE_LABELS: Record<LanguagePreference, string> = {
  auto: 'Automatic',
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  te: 'Telugu (తెలుగు)',
  ta: 'Tamil (தமிழ்)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ml: 'Malayalam (മലയാളം)',
};

export const STYLE_LABELS: Record<CommunicationStyle, string> = {
  english: 'English',
  native_script: 'Native Script',
  hinglish: 'Hinglish',
  tenglish: 'Tenglish',
  tanglish: 'Tanglish',
  kanglish: 'Kanglish',
  manglish: 'Manglish',
};

export interface LanguageIntelligence {
  primaryLanguage: LanguageCode;
  secondaryLanguages: LanguageCode[];
  scriptType: ScriptType;
  communicationStyle: CommunicationStyle;
  preferredResponseLanguage: LanguageCode;
  languageSwitched: boolean;
  explicitOverrideApplied: boolean;
  confidence: number;
  needsClarification: boolean;
  normalizedInterpretation: string;
}

export const SCHEMA_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
  DISPLAY_NAME_MAX: 120,
  EMAIL_MAX: 254,
  WORKSPACE_NAME_MAX: 120,
  CONFIG_NAME_MAX: 120,
  ROLE_TITLE_MAX: 120,
  OPENING_MESSAGE_MAX: 1000,
  LANGUAGES_MAX: 10,
  QUALIFICATION_QUESTIONS_MAX: 15,
  KNOWLEDGE_SOURCES_MAX: 15,
  GUARDRAILS_MAX: 20,
  ESCALATION_RULES_MAX: 15,
  LEAD_NAME_MAX: 120,
  LEAD_COMPANY_MAX: 120,
  LEAD_CONTACT_MAX: 160,
  SCENARIO_DOMAIN_MAX: 80,
  FOLLOW_UP_NOTE_MAX: 500,
  INTENT_MAX: 120,
  OBJECTIONS_MAX: 15,
  HANDOFF_REASON_MAX: 400,
  SUMMARY_MAX: 2000,
  MESSAGE_CONTENT_MAX: 4000,
  GUARDRAIL_NOTE_MAX: 300,
  MODEL_USED_MAX: 80,
  SCENARIO_TITLE_MAX: 140,
  SCENARIO_DESC_MAX: 600,
  SCENARIO_PROMPTS_MAX: 8,
  SCENARIO_BEHAVIORS_MAX: 10,
  RUN_SUMMARY_MAX: 1500,
  RUN_EXCERPT_MAX: 3000,
  RUN_CHECKS_MAX: 12,
  AUDIT_ACTION_MAX: 120,
  AUDIT_DETAIL_MAX: 500,
} as const;

export interface KnowledgeSource {
  id: string;
  title: string;
  category: string;
  content: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: 'admin' | 'operator';
  workspaceName: string;
  compactDensity: boolean;
  autoSummarize: boolean;
  retentionDays: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgentConfig {
  id: string;
  ownerId: string;
  name: string;
  roleTitle: string;
  tone: AgentTone;
  supportedLanguages: string[];
  openingMessage: string;
  qualificationQuestions: string[];
  knowledgeSources: KnowledgeSource[];
  guardrails: string[];
  escalationRules: string[];
  modelName: SupportedModel;
  simulationNoticeEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExtractedLeadFields {
  customerName?: string;
  contactDetails?: string;
  productInterest?: string;
  requirements?: string;
  requestedAmount?: string;
  purpose?: string;
  employmentType?: string;
  monthlyIncomeBand?: string;
  timeline?: string;
  preferredContact?: string;
}

export interface Conversation {
  id: string;
  ownerId: string;
  leadName: string;
  leadCompany: string;
  leadContact: string;
  channel: ConversationChannel;
  scenarioDomain: string;
  qualificationStatus: QualificationStatus;
  disposition: LeadDisposition;
  followUpRequired: boolean;
  followUpNote: string;
  intentDetected: string;
  objections: string[];
  extractedFields: ExtractedLeadFields;
  handoffRequested: boolean;
  handoffReason: string;
  summary: string;
  messageCount: number;
  isDemoMode: boolean;
  languagePreference?: LanguagePreference;
  detectedLanguage?: LanguageCode;
  communicationStyle?: CommunicationStyle;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  detectedIntent: string;
  detectedObjection: string;
  guardrailTriggered: boolean;
  guardrailNote: string;
  latencyMs: number;
  modelUsed: string;
  detectedLanguage?: LanguageCode;
  scriptType?: ScriptType;
  communicationStyle?: CommunicationStyle;
  normalizedInterpretation?: string;
  languageConfidence?: number;
  needsClarification?: boolean;
  createdAt: string;
}

export interface EvaluationScenario {
  id: string;
  ownerId: string;
  title: string;
  category: EvaluationCategory;
  description: string;
  languageTag?: string;
  prospectPrompts: string[];
  expectedBehaviors: string[];
  forbiddenBehaviors: string[];
  expectedExtractedFields?: Partial<ExtractedLeadFields>;
  createdAt: string;
  updatedAt: string;
}

export interface EvaluationCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface EvaluationRun {
  id: string;
  ownerId: string;
  scenarioId: string;
  scenarioTitle: string;
  category: EvaluationCategory;
  languageTag?: string;
  status: EvaluationStatus;
  guardrailPassed: boolean;
  overallScore: number;
  summary: string;
  transcriptExcerpt: string;
  checks: EvaluationCheck[];
  modelUsed: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  ownerId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  createdAt: string;
}

export interface AgentTurnResponse {
  originalMessage: string;
  reply: string;
  detectedIntent: string;
  detectedObjection: string;
  qualificationStatus: QualificationStatus;
  disposition: LeadDisposition;
  followUpRequired: boolean;
  followUpNote: string;
  handoffRequested: boolean;
  handoffReason: string;
  extractedFields: ExtractedLeadFields;
  guardrailTriggered: boolean;
  guardrailNote: string;
  language: LanguageIntelligence;
  modelUsed: string;
  latencyMs: number;
  mode: 'live_gemini' | 'deterministic_demo';
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  timestamp: string;
  version: string;
  geminiConfigured: boolean;
  defaultModel: SupportedModel;
  environment: string;
  mmiSupportedLanguages?: LanguageCode[];
}
