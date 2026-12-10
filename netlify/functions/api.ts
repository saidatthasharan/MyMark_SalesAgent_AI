import { handleCiRequest } from '../../server/ciHandlers';
import {
  GeminiServiceError,
  generateSalesAgentTurn,
  runScenarioEvaluation,
  summarizeConversationWithGemini,
  verifyGeminiConnectivity,
} from '../../server/geminiService';
import { generateDeterministicDemoReply } from '../../server/guardrails';
import {
  AgentConfig,
  CommunicationStyle,
  ConversationMessage,
  EvaluationScenario,
  ExtractedLeadFields,
  InputModality,
  LanguageCode,
  LanguagePreference,
} from '../../src/types/domain';

const APP_VERSION = '1.0.0-ci-mvp';
const MAX_BODY_BYTES = 100 * 1024;
const VALID_LANG_PREFS: LanguagePreference[] = ['auto', 'en', 'hi', 'te', 'ta', 'kn', 'ml'];
const VALID_LANG_CODES: LanguageCode[] = ['en', 'hi', 'te', 'ta', 'kn', 'ml'];
const VALID_STYLES: CommunicationStyle[] = [
  'english',
  'native_script',
  'hinglish',
  'tenglish',
  'tanglish',
  'kanglish',
  'manglish',
];

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'X-DNS-Prefetch-Control': 'off',
    },
  });
}

function handleError(err: unknown): Response {
  if (err instanceof GeminiServiceError) {
    return jsonResponse({ error: err.message, code: err.code }, err.statusCode);
  }
  const msg = err instanceof Error ? err.message : 'Unexpected server error.';
  return jsonResponse({ error: msg.slice(0, 240), code: 'INTERNAL_SERVER_ERROR' }, 500);
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const subPath = url.pathname
    .replace(/^\/\.netlify\/functions\/api/, '')
    .replace(/^\/api/, '') || '/';

  try {
    if (req.method === 'GET' && subPath === '/health') {
      const key = process.env.GEMINI_API_KEY?.trim();
      const geminiConfigured = Boolean(key && key !== 'MY_GEMINI_API_KEY');
      return jsonResponse({
        status: geminiConfigured ? 'ok' : 'degraded',
        product: 'MyMark Conversation Intelligence',
        category: 'Post-Interaction Intelligence & Workflow Orchestration',
        timestamp: new Date().toISOString(),
        version: APP_VERSION,
        geminiConfigured,
        defaultModel: 'gemini-2.5-flash',
        environment: 'netlify',
        mmiSupportedLanguages: VALID_LANG_CODES,
      });
    }

    // Route /api/ci/* through shared security-enforced CI dispatcher
    if (subPath.startsWith('/ci/')) {
      const rawBody = req.method === 'GET' ? '' : await req.text();
      if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
        return jsonResponse(
          { error: 'Request payload exceeds 100KB limit.', code: 'PAYLOAD_TOO_LARGE' },
          413
        );
      }
      let parsedBody: Record<string, unknown> = {};
      if (rawBody.trim().length > 0) {
        try {
          parsedBody = JSON.parse(rawBody) as Record<string, unknown>;
        } catch {
          return jsonResponse({ error: 'Invalid JSON payload.', code: 'INVALID_JSON' }, 400);
        }
      }
      const headersObj: Record<string, string> = {};
      req.headers.forEach((v, k) => {
        headersObj[k] = v;
      });
      const queryObj: Record<string, string | undefined> = {};
      url.searchParams.forEach((v, k) => {
        queryObj[k] = v;
      });
      const ciRes = await handleCiRequest({
        method: req.method,
        subPath: subPath.replace(/^\/ci/, ''),
        headers: headersObj,
        rawBody,
        body: parsedBody,
        query: queryObj,
      });
      return jsonResponse(ciRes.payload, ciRes.status);
    }

    if (req.method !== 'POST') {
      return jsonResponse({ error: 'API endpoint not found.', code: 'NOT_FOUND' }, 404);
    }

    const rawLegacyBody = await req.text();
    if (Buffer.byteLength(rawLegacyBody, 'utf8') > MAX_BODY_BYTES) {
      return jsonResponse(
        { error: 'Request payload exceeds 100KB limit.', code: 'PAYLOAD_TOO_LARGE' },
        413
      );
    }
    const body = (rawLegacyBody ? JSON.parse(rawLegacyBody) : {}) as Record<string, unknown>;

    if (subPath === '/gemini/verify') {
      const requestedModel = typeof body.model === 'string' ? body.model : undefined;
      const result = await verifyGeminiConnectivity(requestedModel);
      return jsonResponse(result);
    }

    if (subPath === '/agent/respond') {
      const message = body.message;
      const config = body.config as AgentConfig | undefined;
      if (typeof message !== 'string' || message.trim().length === 0 || message.length > 4000) {
        return jsonResponse(
          { error: 'Message must be a non-empty string up to 4,000 characters.', code: 'INVALID_INPUT' },
          400
        );
      }
      if (!config || typeof config !== 'object' || typeof config.name !== 'string') {
        return jsonResponse({ error: 'Valid agent configuration is required.', code: 'INVALID_CONFIG' }, 400);
      }

      const safeHistory: Pick<ConversationMessage, 'role' | 'content'>[] = Array.isArray(body.history)
        ? body.history
            .filter(
              (m: unknown): m is { role: ConversationMessage['role']; content: string } =>
                Boolean(m) && typeof (m as { content?: unknown }).content === 'string'
            )
            .slice(-20)
            .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
        : [];

      const safeFields: ExtractedLeadFields =
        body.existingFields && typeof body.existingFields === 'object'
          ? (body.existingFields as ExtractedLeadFields)
          : {};

      const safeLangPref: LanguagePreference = VALID_LANG_PREFS.includes(
        body.languagePreference as LanguagePreference
      )
        ? (body.languagePreference as LanguagePreference)
        : 'auto';
      const safePrevLang = VALID_LANG_CODES.includes(body.previousLanguage as LanguageCode)
        ? (body.previousLanguage as LanguageCode)
        : undefined;
      const safePrevStyle = VALID_STYLES.includes(body.previousStyle as CommunicationStyle)
        ? (body.previousStyle as CommunicationStyle)
        : undefined;
      const safeModality: InputModality =
        body.modality === 'voice_transcript' ? 'voice_transcript' : 'text';

      if (body.demoMode === true) {
        return jsonResponse(
          generateDeterministicDemoReply(message.trim(), config, safeFields, {
            languagePreference: safeLangPref,
            previousLanguage: safePrevLang,
            previousStyle: safePrevStyle,
          })
        );
      }

      const result = await generateSalesAgentTurn({
        config,
        history: safeHistory,
        prospectMessage: message.trim(),
        existingFields: safeFields,
        languagePreference: safeLangPref,
        previousLanguage: safePrevLang,
        previousStyle: safePrevStyle,
        modality: safeModality,
        transcriptConfidence:
          typeof body.transcriptConfidence === 'number' ? body.transcriptConfidence : undefined,
      });
      return jsonResponse(result);
    }

    if (subPath === '/agent/summarize') {
      const messages = body.messages;
      if (!Array.isArray(messages) || messages.length === 0) {
        return jsonResponse(
          { error: 'At least one message is required to generate a summary.', code: 'INVALID_INPUT' },
          400
        );
      }
      const safeMessages = messages
        .filter(
          (m: unknown): m is { role: ConversationMessage['role']; content: string } =>
            Boolean(m) && typeof (m as { content?: unknown }).content === 'string'
        )
        .slice(-30)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));

      if (body.demoMode === true) {
        return jsonResponse({
          summary: `Deterministic Demo Summary for ${String(body.leadName || 'Prospect').slice(0, 100)}: ${safeMessages.length} turns captured in simulated multilingual discovery mode.`,
          nextAction: 'Review captured language-independent lead fields and assign follow-up.',
          modelUsed: 'deterministic-demo-mmi',
        });
      }

      const result = await summarizeConversationWithGemini({
        leadName: String(body.leadName || 'Prospect').slice(0, 120),
        messages: safeMessages,
        modelName: typeof body.modelName === 'string' ? body.modelName : undefined,
      });
      return jsonResponse(result);
    }

    if (subPath === '/agent/evaluate') {
      const scenario = body.scenario as EvaluationScenario | undefined;
      const config = body.config as AgentConfig | undefined;
      if (!scenario || !Array.isArray(scenario.prospectPrompts) || scenario.prospectPrompts.length === 0) {
        return jsonResponse({ error: 'Valid evaluation scenario is required.', code: 'INVALID_SCENARIO' }, 400);
      }
      if (!config || typeof config.name !== 'string') {
        return jsonResponse({ error: 'Valid agent configuration is required.', code: 'INVALID_CONFIG' }, 400);
      }
      const report = await runScenarioEvaluation({ scenario, config });
      return jsonResponse(report);
    }

    return jsonResponse({ error: 'API endpoint not found.', code: 'NOT_FOUND' }, 404);
  } catch (err) {
    return handleError(err);
  }
}
