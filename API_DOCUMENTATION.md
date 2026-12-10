# API Documentation — MyMark Sales Agent AI

All API endpoints are served by `server.ts` under `/api/*`. Rate limiting is enforced at `60 requests / minute` per client IP on AI endpoints. Unknown `/api/*` paths return HTTP `404` JSON.

## 1. `GET /api/health`
Returns server runtime health and whether `GEMINI_API_KEY` is configured (never returns secret values).

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "timestamp": "2026-12-10T09:30:00.000Z",
  "version": "0.9.0",
  "geminiConfigured": true,
  "defaultModel": "gemini-4-hydrogen",
  "environment": "development"
}
```

## 2. `POST /api/gemini/verify`
Performs a minimal live call to `@google/genai` to confirm active connectivity and latency.

**Request:** `{ "model": "gemini-4-hydrogen" | "gemini-3.5-flash-lite" }`  
**Response (`200 OK`):** `{ "connected": true, "model": "gemini-4-hydrogen", "latencyMs": 312, "message": "Verified live connectivity (312ms)." }`  
**Errors:** `503 API_KEY_MISSING`, `403 API_KEY_INVALID`, `429 RATE_LIMITED`, `404 MODEL_NOT_FOUND`, `502 UPSTREAM_ERROR`.

## 3. `POST /api/agent/respond`
Generates a single sales qualification turn using either live Gemini structured output (`demoMode: false`) or the explicitly labeled Deterministic Demo engine (`demoMode: true`).

**Request:**
```json
{
  "message": "I am looking for $15,000 for debt consolidation.",
  "history": [{ "role": "agent", "content": "..." }],
  "config": { "...AgentConfig..." },
  "existingFields": {},
  "demoMode": false
}
```
**Response (`200 OK`):** Returns `AgentTurnResponse` including `reply`, `detectedIntent`, `detectedObjection`, `qualificationStatus`, `disposition`, `followUpRequired`, `followUpNote`, `handoffRequested`, `handoffReason`, `extractedFields`, `guardrailTriggered`, `guardrailNote`, `modelUsed`, `latencyMs`, and `mode`.

## 4. `POST /api/agent/summarize`
Summarizes a conversation transcript and recommends an operational next step.

**Request:** `{ "leadName": "Alex Rivera", "messages": [...], "modelName": "gemini-4-hydrogen", "demoMode": false }`  
**Response (`200 OK`):** `{ "summary": "...", "nextAction": "...", "modelUsed": "gemini-4-hydrogen" }`

## 5. `POST /api/agent/evaluate`
Executes a multi-turn scripted simulation from Evaluation Lab against the active `AgentConfig` via live Gemini and evaluates expected behaviors, forbidden behaviors, and mandatory financial safety guardrails.

**Request:** `{ "scenario": { "...EvaluationScenario..." }, "config": { "...AgentConfig..." } }`  
**Response (`200 OK`):** `{ "status": "passed" | "warning" | "failed", "guardrailPassed": true, "overallScore": 92, "summary": "...", "transcriptExcerpt": "...", "checks": [...], "modelUsed": "gemini-4-hydrogen" }`
