/**
 * Central model configuration and structured fallback telemetry for Conversation Intelligence.
 * Model names may be overridden per deployment without editing the analysis engine.
 */
export const CI_MODEL_CONFIG = {
  primary: process.env.CI_GEMINI_PRIMARY_MODEL?.trim() || 'gemini-4-hydrogen',
  fallback: process.env.CI_GEMINI_FALLBACK_MODEL?.trim() || 'gemini-2.5-flash',
} as const;

export function logModelFallback(params: {
  event: 'primary_model_failed' | 'fallback_model_failed' | 'primary_model_empty' | 'fallback_model_empty';
  model: string;
  error?: unknown;
}): void {
  const errorMessage = params.error instanceof Error
    ? params.error.message
    : params.error === undefined
      ? undefined
      : String(params.error);
  console.warn(JSON.stringify({
    component: 'conversation_intelligence.model_router',
    event: params.event,
    model: params.model,
    error: errorMessage,
    timestamp: new Date().toISOString(),
  }));
}
