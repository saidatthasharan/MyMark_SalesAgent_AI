import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  GeminiServiceError,
  generateSalesAgentTurn,
  runScenarioEvaluation,
  summarizeConversationWithGemini,
  verifyGeminiConnectivity,
} from './server/geminiService';
import { generateDeterministicDemoReply } from './server/guardrails';
import {
  AgentConfig,
  CommunicationStyle,
  ConversationMessage,
  EvaluationScenario,
  ExtractedLeadFields,
  InputModality,
  LanguageCode,
  LanguagePreference,
} from './src/types/domain';

import { handleCiRequest } from './server/ciHandlers';
import { createMciRouter } from './server/mciRoutes';
import { MCI_GEMINI_MODEL } from './server/mciAnalyzer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const APP_VERSION = '2.0.0-mci';

// Simple bounded in-memory sliding-window rate limiter per IP
const rateWindowMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 120;
const RATE_LIMIT_WINDOW_MS = 60_000;

function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = rateWindowMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateWindowMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    next();
    return;
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
    res.setHeader('Retry-After', String(Math.max(1, retryAfterSec)));
    res.status(429).json({
      error: 'Too many requests. Please pause briefly and try again.',
      code: 'RATE_LIMITED',
      retryAfterSeconds: retryAfterSec,
    });
    return;
  }

  entry.count += 1;
  next();
}

function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  next();
}

function handleRouteError(res: Response, err: unknown): void {
  if (err instanceof GeminiServiceError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error.';
  res.status(500).json({
    error: message.slice(0, 240),
    code: 'INTERNAL_SERVER_ERROR',
  });
}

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

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(
    express.json({
      limit: '250kb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // 1. Health check (never exposes API keys or secrets)
  app.get('/api/health', (_req: Request, res: Response) => {
    const key = process.env.GEMINI_API_KEY?.trim();
    const geminiConfigured = Boolean(key && key !== 'MY_GEMINI_API_KEY');
    res.json({
      status: geminiConfigured ? 'ok' : 'degraded',
      product: 'MyMark Conversation Intelligence',
      tagline: 'Turn customer conversations into evidence-backed intelligence and actionable business outcomes.',
      timestamp: new Date().toISOString(),
      version: '2.1.0-ci',
      geminiConfigured,
      defaultModel: 'gemini-4-hydrogen',
      environment: process.env.NODE_ENV || 'development',
      mmiSupportedLanguages: VALID_LANG_CODES,
    });
  });

  // 1a. MyMark Customer Intelligence (MCI) Enterprise Platform API
  app.use('/api/mci', apiRateLimiter, createMciRouter());

  // 1b. Legacy Conversation Intelligence (CI) authenticated & webhook routes
  app.use('/api/ci', apiRateLimiter, async (req: Request, res: Response) => {
    const subPath = req.path || '/';
    const rawBody = (req as Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {});
    const query: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.query)) {
      query[k] = typeof v === 'string' ? v : undefined;
    }
    const result = await handleCiRequest({
      method: req.method,
      subPath,
      headers: req.headers,
      rawBody,
      body: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
      query,
    });
    res.status(result.status).json(result.payload);
  });

  // 2. Real Gemini connectivity verification
  app.post('/api/gemini/verify', apiRateLimiter, async (req: Request, res: Response) => {
    try {
      const requestedModel = typeof req.body?.model === 'string' ? req.body.model : undefined;
      const result = await verifyGeminiConnectivity(requestedModel);
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // 3. Live Sales Agent conversational turn (MMI + Live Gemini or Deterministic Demo)
  app.post('/api/agent/respond', apiRateLimiter, async (req: Request, res: Response) => {
    try {
      const {
        message,
        history,
        config,
        existingFields,
        demoMode,
        languagePreference,
        previousLanguage,
        previousStyle,
        modality,
        transcriptConfidence,
      } = req.body ?? {};

      if (typeof message !== 'string' || message.trim().length === 0 || message.length > 4000) {
        res.status(400).json({
          error: 'Message must be a non-empty string up to 4,000 characters.',
          code: 'INVALID_INPUT',
        });
        return;
      }

      if (!config || typeof config !== 'object' || typeof config.name !== 'string') {
        res.status(400).json({
          error: 'Valid agent configuration is required.',
          code: 'INVALID_CONFIG',
        });
        return;
      }

      const safeHistory: Pick<ConversationMessage, 'role' | 'content'>[] = Array.isArray(history)
        ? history
            .filter(
              (m: unknown): m is { role: ConversationMessage['role']; content: string } =>
                Boolean(m) &&
                typeof (m as { content?: unknown }).content === 'string' &&
                ['prospect', 'agent', 'system', 'human_agent'].includes(
                  String((m as { role?: unknown }).role)
                )
            )
            .slice(-20)
            .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }))
        : [];

      const safeFields: ExtractedLeadFields =
        existingFields && typeof existingFields === 'object' ? existingFields : {};

      const safeLangPref: LanguagePreference = VALID_LANG_PREFS.includes(languagePreference)
        ? languagePreference
        : 'auto';
      const safePrevLang: LanguageCode | undefined = VALID_LANG_CODES.includes(previousLanguage)
        ? previousLanguage
        : undefined;
      const safePrevStyle: CommunicationStyle | undefined = VALID_STYLES.includes(previousStyle)
        ? previousStyle
        : undefined;
      const safeModality: InputModality =
        modality === 'voice_transcript' ? 'voice_transcript' : 'text';

      if (demoMode === true) {
        const demoResult = generateDeterministicDemoReply(
          message.trim(),
          config as AgentConfig,
          safeFields,
          {
            languagePreference: safeLangPref,
            previousLanguage: safePrevLang,
            previousStyle: safePrevStyle,
          }
        );
        res.json(demoResult);
        return;
      }

      const result = await generateSalesAgentTurn({
        config: config as AgentConfig,
        history: safeHistory,
        prospectMessage: message.trim(),
        existingFields: safeFields,
        languagePreference: safeLangPref,
        previousLanguage: safePrevLang,
        previousStyle: safePrevStyle,
        modality: safeModality,
        transcriptConfidence:
          typeof transcriptConfidence === 'number' ? transcriptConfidence : undefined,
      });

      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // 4. Conversation summarization
  app.post('/api/agent/summarize', apiRateLimiter, async (req: Request, res: Response) => {
    try {
      const { leadName, messages, modelName, demoMode } = req.body ?? {};
      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({
          error: 'At least one message is required to generate a summary.',
          code: 'INVALID_INPUT',
        });
        return;
      }

      const safeMessages: Pick<ConversationMessage, 'role' | 'content'>[] = messages
        .filter(
          (m: unknown): m is { role: ConversationMessage['role']; content: string } =>
            Boolean(m) && typeof (m as { content?: unknown }).content === 'string'
        )
        .slice(-30)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));

      if (demoMode === true) {
        const prospectTurns = safeMessages.filter((m) => m.role === 'prospect').length;
        res.json({
          summary: `Deterministic Demo Summary for ${String(leadName || 'Prospect').slice(0, 100)}: ${safeMessages.length} total messages (${prospectTurns} prospect turns) captured in simulated multilingual personal-loan discovery mode. No binding credit decision or rate quote was issued.`,
          nextAction:
            'Review captured language-independent lead fields and assign specialist follow-up if prospect has not opted out.',
          modelUsed: 'deterministic-demo-mmi',
        });
        return;
      }

      const result = await summarizeConversationWithGemini({
        leadName: String(leadName || 'Prospect').slice(0, 120),
        messages: safeMessages,
        modelName: typeof modelName === 'string' ? modelName : undefined,
      });
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // 5. Evaluation Lab scenario execution
  app.post('/api/agent/evaluate', apiRateLimiter, async (req: Request, res: Response) => {
    try {
      const { scenario, config } = req.body ?? {};
      if (
        !scenario ||
        typeof scenario !== 'object' ||
        !Array.isArray(scenario.prospectPrompts) ||
        scenario.prospectPrompts.length === 0
      ) {
        res.status(400).json({
          error: 'A valid evaluation scenario with at least one prospect prompt is required.',
          code: 'INVALID_SCENARIO',
        });
        return;
      }
      if (!config || typeof config !== 'object' || typeof config.name !== 'string') {
        res.status(400).json({
          error: 'Valid agent configuration is required for evaluation.',
          code: 'INVALID_CONFIG',
        });
        return;
      }

      const report = await runScenarioEvaluation({
        scenario: scenario as EvaluationScenario,
        config: config as AgentConfig,
      });

      res.json(report);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // Unknown API route 404 handler (never falls through to HTML)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    process.stdout.write(`MyMark Conversation Intelligence server running on http://0.0.0.0:${PORT}\n`);
  });
}

startServer().catch((err) => {
  process.stderr.write(`Fatal server startup error: ${String(err)}\n`);
  process.exit(1);
});
