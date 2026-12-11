// ============================================================================
// MyMark Conversation Intelligence — Post-Interaction Ingestion Pipeline
// Uses existing MMI v2 (analyzeLanguageInput) and security utilities
// (redactSensitiveData, scanAndIsolateUntrustedText, computeIdempotencyKey).
// Supports all 7 channels and both current and legacy ingestion payload formats.
// ============================================================================

import crypto from 'crypto';
import {
  CiCommunicationStyle,
  CompletedInteraction,
  CustomerIdentityClaim,
  InteractionChannel,
  InteractionLanguageSummary,
  InteractionSourceType,
  SupportedCiLanguage,
  TranscriptSegment,
} from '../src/types/ci';
import { analyzeLanguageInput } from './mmi';
import {
  computeIdempotencyKey,
  redactSensitiveData,
  scanAndIsolateUntrustedText,
} from './security';

export interface RawSegmentInput {
  speaker: 'customer' | 'agent' | 'system';
  speakerLabel?: string;
  startSec?: number;
  endSec?: number;
  startMs?: number;
  endMs?: number;
  text: string;
  transcriptConfidence?: number;
  asrConfidence?: number;
}

export interface IngestInteractionPayload {
  tenantId?: string;
  externalInteractionId?: string;
  externalRef?: string;
  sourceProvider?: string;
  sourceType?: InteractionSourceType;
  channel?: InteractionChannel;
  sourceChannel?: InteractionChannel;
  startedAt?: string;
  endedAt?: string;
  durationSec?: number;
  businessDomain?: string;
  customerRef?: string;
  customerName?: string;
  verifiedIdentifiers?: Partial<CustomerIdentityClaim>;
  identityClaims?: CustomerIdentityClaim;
  segments?: RawSegmentInput[];
  rawTranscript?: string;
  rawTranscriptText?: string;
  metadata?: Record<string, string>;
}

const VALID_CHANNELS: InteractionChannel[] = [
  'ai_voice_call',
  'human_voice_call',
  'contact_centre',
  'meeting_transcript',
  'customer_email',
  'chat_conversation',
  'manual_entry',
];

const VALID_SOURCE_TYPES: InteractionSourceType[] = [
  'third_party_ai_calling_agent',
  'human_telecaller',
  'contact_centre_executive',
  'support_representative',
  'sales_representative',
  'meeting_recorder',
  'email_gateway',
  'chat_platform',
  'external_webhook',
  'manual_transcript_upload',
];

function parseRawTranscriptToSegments(rawTranscript: string): RawSegmentInput[] {
  const lines = rawTranscript
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let cursorSec = 0;
  return lines.map((line) => {
    const match = line.match(
      /^(customer|caller|client|prospect|patient|shipper|agent|rep|ai agent|bot|executive|system|support|engineer)\s*[:\-]\s*(.+)$/i
    );
    let speaker: 'customer' | 'agent' | 'system' = 'customer';
    let speakerLabel = 'Customer';
    let text = line;

    if (match) {
      const role = match[1].toLowerCase();
      text = match[2].trim();
      if (['agent', 'rep', 'ai agent', 'bot', 'executive', 'support', 'engineer'].includes(role)) {
        speaker = 'agent';
        speakerLabel = match[1];
      } else if (role === 'system') {
        speaker = 'system';
        speakerLabel = 'System';
      } else {
        speaker = 'customer';
        speakerLabel = match[1];
      }
    }

    const startSec = cursorSec;
    const dur = Math.max(4, Math.min(45, Math.ceil(text.split(/\s+/).length * 0.6)));
    cursorSec += dur;
    return {
      speaker,
      speakerLabel,
      startSec,
      endSec: cursorSec,
      text,
      transcriptConfidence: 0.91,
    };
  });
}

function extractInlineIdentityClaims(
  segments: TranscriptSegment[],
  provided?: CustomerIdentityClaim
): CustomerIdentityClaim {
  const claims: CustomerIdentityClaim = { ...(provided ?? {}) };
  const combined = segments.map((s) => s.redactedText).join(' ');

  if (!claims.customerId) {
    const custMatch = combined.match(/\b(CUST-[A-Z0-9-]{4,24})\b/i);
    if (custMatch) claims.customerId = custMatch[1].toUpperCase();
  }
  if (!claims.accountId) {
    const acctMatch = combined.match(/\b(ACCT-[A-Z0-9-]{4,24})\b/i);
    if (acctMatch) claims.accountId = acctMatch[1].toUpperCase();
  }
  if (!claims.applicationId) {
    const appMatch = combined.match(
      /\b(APP-[A-Z0-9-]{4,24}|SUB-[A-Z0-9-]{4,24}|CASE-[A-Z0-9-]{4,24}|SHIP-[A-Z0-9-]{4,24})\b/i
    );
    if (appMatch) claims.applicationId = appMatch[1].toUpperCase();
  }
  if (!claims.orderId) {
    const ordMatch = combined.match(/\b(ORD-[A-Z0-9-]{4,24})\b/i);
    if (ordMatch) claims.orderId = ordMatch[1].toUpperCase();
  }

  return claims;
}

export function buildNormalizedInteraction(params: {
  tenantId: string;
  payload: IngestInteractionPayload;
  defaultBusinessDomain?: string;
  reportingLanguage?: SupportedCiLanguage;
}): CompletedInteraction {
  const { tenantId, payload, defaultBusinessDomain, reportingLanguage = 'en' } = params;

  const externalInteractionId = String(
    payload.externalInteractionId || payload.externalRef || ''
  ).trim();
  const sourceProvider = String(payload.sourceProvider || '').trim();

  if (!externalInteractionId || externalInteractionId.length > 140) {
    throw new Error('externalInteractionId is required and must be under 140 characters.');
  }
  if (!sourceProvider || sourceProvider.length > 140) {
    throw new Error('sourceProvider is required and must be under 140 characters.');
  }

  const rawTextSource = payload.rawTranscript || payload.rawTranscriptText || '';
  const rawSegments: RawSegmentInput[] =
    Array.isArray(payload.segments) && payload.segments.length > 0
      ? payload.segments
      : typeof rawTextSource === 'string' && rawTextSource.trim().length > 0
        ? parseRawTranscriptToSegments(rawTextSource)
        : [];

  if (rawSegments.length === 0) {
    throw new Error('At least one transcript segment or non-empty rawTranscript is required.');
  }
  if (rawSegments.length > 250) {
    throw new Error('Interaction exceeds maximum 250 segments per ingestion batch.');
  }

  const interactionId = `int_${crypto.randomBytes(6).toString('hex')}`;
  let totalPiiRedactions = 0;
  const injectionSignals = new Set<string>();
  let runningSec = 0;

  const languageCounts = new Map<SupportedCiLanguage, number>();
  const customerLanguageCounts = new Map<SupportedCiLanguage, number>();
  const stylesSet = new Set<CiCommunicationStyle>();
  const switchPoints: InteractionLanguageSummary['switchPoints'] = [];
  let prevCustomerLang: SupportedCiLanguage | undefined;
  let prevCustomerStyle: CiCommunicationStyle | undefined;

  const segments: TranscriptSegment[] = rawSegments.map((seg, idx) => {
    const rawText = String(seg.text || '').trim().slice(0, 4000);
    const pii = redactSensitiveData(rawText);
    totalPiiRedactions += pii.redactionCount;

    const inj = scanAndIsolateUntrustedText(rawText);
    for (const sig of inj.matchedSignals) injectionSignals.add(sig);

    const mmi = analyzeLanguageInput({
      originalText: rawText,
      modality: 'voice_transcript',
      transcriptConfidence: seg.transcriptConfidence ?? seg.asrConfidence ?? 0.9,
      previousLanguage: seg.speaker === 'customer' ? prevCustomerLang : undefined,
      previousStyle: seg.speaker === 'customer' ? prevCustomerStyle : undefined,
    });

    const detectedLang = mmi.primaryLanguage as SupportedCiLanguage;
    languageCounts.set(detectedLang, (languageCounts.get(detectedLang) ?? 0) + 1);
    stylesSet.add(mmi.communicationStyle);

    const startSec =
      typeof seg.startSec === 'number'
        ? seg.startSec
        : typeof seg.startMs === 'number'
          ? Math.round(seg.startMs / 1000)
          : runningSec;
    const endSec =
      typeof seg.endSec === 'number'
        ? seg.endSec
        : typeof seg.endMs === 'number'
          ? Math.round(seg.endMs / 1000)
          : startSec + Math.max(4, Math.ceil(rawText.split(/\s+/).length * 0.55));
    runningSec = Math.max(runningSec, endSec);

    const segmentId = `seg_${String(idx + 1).padStart(3, '0')}`;
    if (seg.speaker === 'customer') {
      customerLanguageCounts.set(detectedLang, (customerLanguageCounts.get(detectedLang) ?? 0) + 1);
      if (prevCustomerLang && prevCustomerLang !== detectedLang) {
        switchPoints.push({
          segmentId,
          from: prevCustomerLang,
          to: detectedLang,
          timestampMs: startSec * 1000,
        });
      }
      prevCustomerLang = detectedLang;
      prevCustomerStyle = mmi.communicationStyle;
    }

    const conf =
      typeof seg.transcriptConfidence === 'number'
        ? Math.max(0.1, Math.min(1, seg.transcriptConfidence))
        : typeof seg.asrConfidence === 'number'
          ? Math.max(0.1, Math.min(1, seg.asrConfidence))
          : 0.9;

    return {
      segmentId,
      interactionId,
      speaker: seg.speaker === 'agent' || seg.speaker === 'system' ? seg.speaker : 'customer',
      speakerLabel:
        seg.speakerLabel ||
        (seg.speaker === 'agent'
          ? 'External Representative'
          : seg.speaker === 'system'
            ? 'System'
            : 'Customer'),
      startSec,
      endSec,
      startMs: startSec * 1000,
      endMs: endSec * 1000,
      rawText,
      originalText: rawText,
      redactedText: pii.redactedText,
      detectedLanguage: detectedLang,
      secondaryLanguages: mmi.secondaryLanguages as SupportedCiLanguage[],
      scriptType: mmi.scriptType,
      communicationStyle: mmi.communicationStyle,
      transcriptConfidence: conf,
      asrConfidence: conf,
      isUncertain: conf < 0.65,
      piiRedactedCount: pii.redactionCount,
      redactionCount: pii.redactionCount,
      injectionFlagged: inj.flagged,
      promptInjectionFlagged: inj.flagged,
    };
  });

  const dominantMap = customerLanguageCounts.size > 0 ? customerLanguageCounts : languageCounts;
  const sortedDominant = Array.from(dominantMap.entries()).sort((a, b) => b[1] - a[1]);
  const primaryLanguage: SupportedCiLanguage = sortedDominant[0]?.[0] ?? 'en';

  const languageSummary: InteractionLanguageSummary = {
    primaryLanguage,
    languagesDetected:
      languageCounts.size > 0 ? Array.from(languageCounts.keys()) : ['en'],
    codeMixedStyles: Array.from(stylesSet),
    languageSwitchCount: switchPoints.length,
    switchPoints,
    reportingLanguage,
  };

  const reqChannel = payload.channel || payload.sourceChannel;
  const channel: InteractionChannel =
    reqChannel && VALID_CHANNELS.includes(reqChannel) ? reqChannel : 'ai_voice_call';

  const sourceType: InteractionSourceType =
    payload.sourceType && VALID_SOURCE_TYPES.includes(payload.sourceType)
      ? payload.sourceType
      : 'third_party_ai_calling_agent';

  const nowIso = new Date().toISOString();
  const durationSec =
    typeof payload.durationSec === 'number' && payload.durationSec > 0
      ? payload.durationSec
      : Math.max(10, runningSec);

  const endedAt = payload.endedAt || nowIso;
  const startedAt =
    payload.startedAt || new Date(new Date(endedAt).getTime() - durationSec * 1000).toISOString();

  const idempotencyKey = computeIdempotencyKey([tenantId, sourceProvider, externalInteractionId]);
  const rawTranscriptSha256 = crypto
    .createHash('sha256')
    .update(segments.map((s) => s.rawText).join('\n'))
    .digest('hex');

  const mergedClaims: CustomerIdentityClaim = {
    ...(payload.verifiedIdentifiers ?? {}),
    ...(payload.identityClaims ?? {}),
    claimedName:
      payload.identityClaims?.claimedName || payload.customerName || undefined,
  };
  if (
    !mergedClaims.customerId &&
    payload.customerRef &&
    /^CUST-/i.test(payload.customerRef.trim())
  ) {
    mergedClaims.customerId = payload.customerRef.trim().toUpperCase();
  }

  const identityClaims = extractInlineIdentityClaims(segments, mergedClaims);

  return {
    interactionId,
    tenantId,
    idempotencyKey,
    externalInteractionId,
    sourceProvider,
    sourceType,
    channel,
    startedAt,
    endedAt,
    durationSec,
    ingestedAt: nowIso,
    processingStatus: 'ingested',
    reviewStatus: 'pending_review',
    businessDomain:
      String(payload.businessDomain || '').trim() ||
      defaultBusinessDomain ||
      'General Enterprise Operations',
    identityClaims,
    segments,
    languageSummary,
    rawTranscriptSha256,
    totalPiiRedactions,
    promptInjectionDetected: injectionSignals.size > 0,
    promptInjectionSignals: Array.from(injectionSignals),
    duplicateAttemptsBlocked: 0,
    correlation: {
      status: 'pending_correlation',
      matchStatus: 'unmatched',
      erpRecords: [],
      candidates: [],
      ambiguousCandidates: [],
      correlationExplanation: 'Awaiting verified-ID CRM/ERP correlation.',
      linkedByRule: 'pending',
    },
    metadata: payload.metadata,
  };
}
