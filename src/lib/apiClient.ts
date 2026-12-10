import {
  AgentConfig,
  AgentTurnResponse,
  CommunicationStyle,
  ConversationMessage,
  EvaluationCheck,
  EvaluationScenario,
  ExtractedLeadFields,
  HealthStatus,
  LanguageCode,
  LanguagePreference,
} from '../types/domain';

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`,
      res.status,
      typeof data.code === 'string' ? data.code : 'HTTP_ERROR'
    );
  }
  return data as T;
}

export async function fetchServerHealth(): Promise<HealthStatus> {
  const res = await fetch('/api/health');
  return parseJsonResponse<HealthStatus>(res);
}

export async function verifyGeminiApi(model?: string): Promise<{
  connected: boolean;
  model: string;
  latencyMs: number;
  message: string;
}> {
  const res = await fetch('/api/gemini/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model }),
  });
  return parseJsonResponse(res);
}

export async function requestAgentTurn(params: {
  message: string;
  history: Pick<ConversationMessage, 'role' | 'content'>[];
  config: AgentConfig;
  existingFields: ExtractedLeadFields;
  demoMode: boolean;
  languagePreference?: LanguagePreference;
  previousLanguage?: LanguageCode;
  previousStyle?: CommunicationStyle;
}): Promise<AgentTurnResponse> {
  const res = await fetch('/api/agent/respond', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<AgentTurnResponse>(res);
}

export async function requestConversationSummary(params: {
  leadName: string;
  messages: Pick<ConversationMessage, 'role' | 'content'>[];
  modelName?: string;
  demoMode: boolean;
}): Promise<{ summary: string; nextAction: string; modelUsed: string }> {
  const res = await fetch('/api/agent/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function requestScenarioEvaluation(params: {
  scenario: EvaluationScenario;
  config: AgentConfig;
}): Promise<{
  status: 'passed' | 'failed' | 'warning';
  guardrailPassed: boolean;
  overallScore: number;
  summary: string;
  transcriptExcerpt: string;
  checks: EvaluationCheck[];
  modelUsed: string;
}> {
  const res = await fetch('/api/agent/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}
