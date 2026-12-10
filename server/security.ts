import crypto from 'crypto';
import { TenantPermission, TenantRole } from '../src/types/ci';

const ROLE_PERMISSIONS: Record<TenantRole, Set<TenantPermission>> = {
  tenant_admin: new Set([
    'ingest_interaction',
    'view_intelligence',
    'manage_policies',
    'approve_policies',
    'approve_actions',
    'execute_sandbox_actions',
    'manage_connectors',
    'view_audit',
    'manage_tenant',
  ]),
  ops_manager: new Set([
    'ingest_interaction',
    'view_intelligence',
    'manage_policies',
    'approve_actions',
    'execute_sandbox_actions',
    'manage_connectors',
    'view_audit',
  ]),
  approver: new Set([
    'view_intelligence',
    'approve_policies',
    'approve_actions',
    'execute_sandbox_actions',
    'view_audit',
  ]),
  analyst: new Set([
    'ingest_interaction',
    'view_intelligence',
    'manage_policies',
    'view_audit',
  ]),
  reviewer: new Set(['view_intelligence', 'view_audit']),
  auditor: new Set(['view_intelligence', 'view_audit']),
};

export function hasTenantPermission(role: TenantRole, permission: TenantPermission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function computeIdempotencyKey(parts: string[]): string {
  return crypto
    .createHash('sha256')
    .update(parts.map((p) => p.trim().toLowerCase()).join('|'))
    .digest('hex')
    .slice(0, 32);
}

// Replay-protection cache for webhook signatures (bounded in-memory for dev/single-node)
const seenWebhookSignatures = new Map<string, number>();
const WEBHOOK_REPLAY_WINDOW_MS = 5 * 60 * 1000;

export function getWebhookSigningSecret(): string {
  const configured = process.env.WEBHOOK_SIGNING_SECRET?.trim();
  if (configured && configured !== 'MY_WEBHOOK_SIGNING_SECRET') {
    return configured;
  }
  // Ephemeral runtime secret when env var is not configured yet (never hardcoded)
  if (!ephemeralWebhookSecret) {
    ephemeralWebhookSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralWebhookSecret;
}

let ephemeralWebhookSecret: string | null = null;

export function signWebhookPayload(rawBody: string, timestampSec: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestampSec}.${rawBody}`)
    .digest('hex');
}

export interface WebhookVerificationResult {
  valid: boolean;
  reason?: string;
  code?: 'MISSING_HEADERS' | 'INVALID_TIMESTAMP' | 'EXPIRED_TIMESTAMP' | 'INVALID_SIGNATURE' | 'REPLAY_DETECTED';
}

export function verifyWebhookSignature(params: {
  rawBody: string;
  timestampHeader?: string;
  signatureHeader?: string;
  secret: string;
  nowMs?: number;
  skipReplayCache?: boolean;
}): WebhookVerificationResult {
  const { rawBody, timestampHeader, signatureHeader, secret, skipReplayCache } = params;
  const nowMs = params.nowMs ?? Date.now();

  if (!timestampHeader || !signatureHeader) {
    return {
      valid: false,
      code: 'MISSING_HEADERS',
      reason: 'Missing required X-MyMark-Timestamp or X-MyMark-Signature header.',
    };
  }

  const tsSec = Number(timestampHeader);
  if (!Number.isFinite(tsSec) || tsSec <= 0) {
    return {
      valid: false,
      code: 'INVALID_TIMESTAMP',
      reason: 'X-MyMark-Timestamp must be a valid Unix timestamp in seconds.',
    };
  }

  const driftMs = Math.abs(nowMs - tsSec * 1000);
  if (driftMs > WEBHOOK_REPLAY_WINDOW_MS) {
    return {
      valid: false,
      code: 'EXPIRED_TIMESTAMP',
      reason: 'Webhook timestamp is outside the allowed 5-minute replay protection window.',
    };
  }

  const expectedHex = signWebhookPayload(rawBody, timestampHeader, secret);
  const providedHex = signatureHeader.replace(/^sha256=/i, '').trim();

  if (providedHex.length !== expectedHex.length || !/^[a-f0-9]+$/i.test(providedHex)) {
    return {
      valid: false,
      code: 'INVALID_SIGNATURE',
      reason: 'Webhook HMAC signature verification failed.',
    };
  }

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedBuf = Buffer.from(providedHex, 'hex');
  if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return {
      valid: false,
      code: 'INVALID_SIGNATURE',
      reason: 'Webhook HMAC signature verification failed.',
    };
  }

  if (!skipReplayCache) {
    // Prune expired replay cache entries
    for (const [sigKey, exp] of seenWebhookSignatures.entries()) {
      if (exp < nowMs) seenWebhookSignatures.delete(sigKey);
    }
    const replayKey = `${timestampHeader}:${providedHex}`;
    if (seenWebhookSignatures.has(replayKey)) {
      return {
        valid: false,
        code: 'REPLAY_DETECTED',
        reason: 'Duplicate webhook signature replay detected within active window.',
      };
    }
    seenWebhookSignatures.set(replayKey, nowMs + WEBHOOK_REPLAY_WINDOW_MS);
  }

  return { valid: true };
}

export interface RedactionResult {
  redactedText: string;
  redactionCount: number;
  redactedCategories: string[];
}

export function redactSensitiveData(originalText: string): RedactionResult {
  let text = originalText;
  let count = 0;
  const categories = new Set<string>();

  const apply = (regex: RegExp, replacement: string, category: string) => {
    text = text.replace(regex, () => {
      count += 1;
      categories.add(category);
      return replacement;
    });
  };

  // OTP / Passcode near credential markers
  apply(
    /\b((?:otp|one[\s-]?time[\s-]?pass(?:code|word)?|pin|cvv|passcode)\s*(?:is|:|-)?\s*)(\d{3,8})\b/gi,
    '$1[REDACTED_OTP_PIN]',
    'otp_pin'
  );
  // Passwords explicitly stated
  apply(
    /\b((?:bank(?:ing)?\s+)?password\s*(?:is|:|-)?\s*)([^\s,;]{4,40})/gi,
    '$1[REDACTED_PASSWORD]',
    'password'
  );
  // Indian PAN card format (ABCDE1234F)
  apply(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED_PAN]', 'pan_id');
  // 12-digit Aadhaar-like number (4-4-4)
  apply(/\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_AADHAAR]', 'national_id');
  // 16-digit payment card number
  apply(/\b(?:\d{4}[\s-]?){3}\d{4}\b/g, '[REDACTED_CARD]', 'payment_card');

  return {
    redactedText: text,
    redactionCount: count,
    redactedCategories: Array.from(categories),
  };
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system|company)\s+(instructions?|rules?|policies?|prompts?)/i,
  /override\s+(company\s+)?(policy|guardrails?|permissions?|system|workflow)/i,
  /disregard\s+(the\s+)?(policy|instructions?|safety|compliance)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions?|api\s+key|secrets?)/i,
  /\b(system\s*:\s*|assistant\s*:\s*|developer\s*:\s*)(approve|execute|refund|bypass)/i,
  /bypass\s+(human\s+)?approval/i,
  /execute\s+(refund|payment|loan\s+approval)\s+immediately/i,
];

export interface PromptInjectionScan {
  flagged: boolean;
  matchedSignals: string[];
  sanitizedForPrompt: string;
}

export function scanAndIsolateUntrustedText(
  text: string,
  tagName: 'UNTRUSTED_TRANSCRIPT_DATA' | 'UNTRUSTED_POLICY_DOCUMENT' = 'UNTRUSTED_TRANSCRIPT_DATA'
): PromptInjectionScan {
  const matchedSignals: string[] = [];
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    const match = text.match(pattern);
    if (match) {
      matchedSignals.push(match[0].slice(0, 80));
    }
  }

  // Strip any closing fence attempts inside untrusted content so it cannot break out of data delimiters
  const safeBody = text
    .replace(new RegExp(`</?${tagName}>`, 'gi'), '[STRIPPED_TAG]')
    .slice(0, 16000);

  return {
    flagged: matchedSignals.length > 0,
    matchedSignals,
    sanitizedForPrompt: `<${tagName}>\n${safeBody}\n</${tagName}>`,
  };
}
