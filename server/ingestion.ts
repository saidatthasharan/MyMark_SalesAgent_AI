import crypto from 'crypto';
import {
  ConsentMetadata,
  InteractionChannel,
  InteractionRecord,
  ProcessingStatus,
  SpeakerRole,
  TranscriptSegment,
} from '../src/types/ci';
import { LanguageCode } from '../src/types/domain';
import { analyzeTranscriptSegments, RawTranscriptSegmentInput } from './mmi';
import { computeIdempotencyKey } from './security';

export interface IngestInteractionInput {
  tenantId: string;
  externalRef: string;
  sourceProvider: string;
  sourceChannel: InteractionChannel;
  businessDomain?: string;
  customerRef: string;
  customerName?: string;
  verifiedIdentifiers?: InteractionRecord['verifiedIdentifiers'];
  agentRef?: string;
  agentType?: InteractionRecord['agentType'];
  startedAt?: string;
  endedAt?: string;
  durationSec?: number;
  mediaStorageRef?: string;
  consentMetadata?: ConsentMetadata;
  isSandboxData?: boolean;
  reportingLanguage?: LanguageCode;
  segments?: RawTranscriptSegmentInput[];
  rawTranscriptText?: string;
}

export interface IngestResult {
  interaction: InteractionRecord;
  segments: TranscriptSegment[];
  idempotencyKey: string;
  wasDuplicate: boolean;
}

const VALID_STATUS_TRANSITIONS: Record<ProcessingStatus, ProcessingStatus[]> = {
  received: ['queued', 'transcribing', 'analysing', 'failed'],
  queued: ['transcribing', 'analysing', 'failed', 'requires_retry'],
  transcribing: ['analysing', 'failed', 'requires_retry'],
  analysing: ['awaiting_review', 'analysed', 'action_pending', 'failed', 'requires_retry'],
  awaiting_review: ['analysed', 'action_pending', 'action_completed', 'failed'],
  analysed: ['action_pending', 'action_completed', 'awaiting_review'],
  action_pending: ['action_completed', 'awaiting_review', 'failed', 'requires_retry'],
  action_completed: ['action_completed'],
  failed: ['requires_retry', 'queued', 'analysing'],
  requires_retry: ['queued', 'analysing', 'failed'],
};

export function canTransitionStatus(from: ProcessingStatus, to: ProcessingStatus): boolean {
  if (from === to) return true;
  return VALID_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionProcessingStatus(
  interaction: InteractionRecord,
  nextStatus: ProcessingStatus,
  failureReason?: string
): InteractionRecord {
  if (!canTransitionStatus(interaction.processingStatus, nextStatus)) {
    throw new Error(
      `Invalid interaction status transition from "${interaction.processingStatus}" to "${nextStatus}".`
    );
  }
  return {
    ...interaction,
    processingStatus: nextStatus,
    failureReason: nextStatus === 'failed' || nextStatus === 'requires_retry' ? failureReason : undefined,
    retryCount:
      nextStatus === 'requires_retry' ? interaction.retryCount + 1 : interaction.retryCount,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Parses a plain-text completed call transcript into structured speaker segments.
 * Supports formats like:
 *   [00:05] Customer: Nenu already personal loan documents submit chesanu...
 *   AI Caller: Thank you for confirming...
 *   Representative: Let me check your application status.
 */
export function parseRawTranscriptText(rawText: string): RawTranscriptSegmentInput[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const segments: RawTranscriptSegmentInput[] = [];
  let cursorMs = 0;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    let explicitStartMs: number | null = null;

    const tsMatch = line.match(/^\[(\d{1,2}):(\d{2})\]\s*(.*)$/);
    if (tsMatch) {
      explicitStartMs = (Number(tsMatch[1]) * 60 + Number(tsMatch[2])) * 1000;
      line = tsMatch[3].trim();
    }

    let speaker: SpeakerRole = i % 2 === 0 ? 'ai_caller' : 'customer';
    let speakerLabel = speaker === 'ai_caller' ? 'AI Caller' : 'Customer';
    let text = line;

    const prefixMatch = line.match(
      /^(customer|caller|prospect|client|user|representative|agent|rep|telecaller|executive|ai\s*caller|ai\s*agent|bot|system)\s*:\s*(.+)$/i
    );
    if (prefixMatch) {
      const rawRole = prefixMatch[1].toLowerCase().trim();
      text = prefixMatch[2].trim();
      if (['customer', 'caller', 'prospect', 'client', 'user'].includes(rawRole)) {
        speaker = 'customer';
        speakerLabel = 'Customer';
      } else if (['ai caller', 'ai agent', 'bot'].includes(rawRole)) {
        speaker = 'ai_caller';
        speakerLabel = 'External AI Caller';
      } else if (rawRole === 'system') {
        speaker = 'system';
        speakerLabel = 'System';
      } else {
        speaker = 'representative';
        speakerLabel = 'Representative';
      }
    }

    const startMs = explicitStartMs !== null ? explicitStartMs : cursorMs;
    const durationMs = Math.max(2500, Math.min(18000, text.length * 85));
    const endMs = startMs + durationMs;
    cursorMs = endMs + 400;

    segments.push({
      segmentId: `seg_${String(i + 1).padStart(3, '0')}`,
      speaker,
      speakerLabel,
      startMs,
      endMs,
      text,
      asrConfidence: 0.93,
    });
  }

  return segments;
}

/**
 * Validates and builds a canonical InteractionRecord + immutable TranscriptSegments.
 * Rejects large embedded audio payloads (must use mediaStorageRef URI instead).
 */
export function buildIngestedInteraction(input: IngestInteractionInput): {
  interaction: InteractionRecord;
  segments: TranscriptSegment[];
  idempotencyKey: string;
} {
  if (!input.tenantId?.trim()) {
    throw new Error('tenantId is required for interaction ingestion.');
  }
  if (!input.externalRef?.trim()) {
    throw new Error('externalRef is required for idempotent ingestion.');
  }
  if (!input.sourceProvider?.trim()) {
    throw new Error('sourceProvider is required.');
  }

  if (input.mediaStorageRef) {
    if (input.mediaStorageRef.startsWith('data:audio') || input.mediaStorageRef.length > 512) {
      throw new Error(
        'Audio files must not be sent inline over JSON endpoints. Store audio in object storage and supply a short mediaStorageRef URI.'
      );
    }
  }

  const rawSegments: RawTranscriptSegmentInput[] =
    Array.isArray(input.segments) && input.segments.length > 0
      ? input.segments
      : input.rawTranscriptText && input.rawTranscriptText.trim().length > 0
        ? parseRawTranscriptText(input.rawTranscriptText)
        : [];

  if (rawSegments.length === 0) {
    throw new Error('At least one transcript segment or rawTranscriptText is required.');
  }

  const idempotencyKey = computeIdempotencyKey([
    input.tenantId.trim(),
    input.sourceProvider.trim().toLowerCase(),
    input.externalRef.trim(),
  ]);

  const now = new Date().toISOString();
  const interactionId = `int_${crypto
    .createHash('sha256')
    .update(idempotencyKey)
    .digest('hex')
    .slice(0, 12)}`;

  const { segments, languageSummary } = analyzeTranscriptSegments(
    interactionId,
    rawSegments,
    input.reportingLanguage || 'en'
  );

  const lastSegmentEndSec = Math.ceil(
    segments.reduce((max, seg) => Math.max(max, seg.endMs), 0) / 1000
  );

  const interaction: InteractionRecord = {
    interactionId,
    tenantId: input.tenantId.trim(),
    externalRef: input.externalRef.trim(),
    idempotencyKey,
    sourceProvider: input.sourceProvider.trim(),
    sourceChannel: input.sourceChannel,
    businessDomain: input.businessDomain?.trim() || 'Financial Services — Personal Loans',
    customerRef: input.customerRef?.trim() || 'UNKNOWN_CUSTOMER',
    customerName: input.customerName?.trim(),
    verifiedIdentifiers: {
      customerId: input.verifiedIdentifiers?.customerId?.trim() || undefined,
      applicationId: input.verifiedIdentifiers?.applicationId?.trim() || undefined,
      phone: input.verifiedIdentifiers?.phone?.trim() || undefined,
      email: input.verifiedIdentifiers?.email?.trim() || undefined,
      orderId: input.verifiedIdentifiers?.orderId?.trim() || undefined,
    },
    agentRef: input.agentRef?.trim() || 'ext_caller_01',
    agentType: input.agentType || 'third_party_ai_caller',
    startedAt: input.startedAt || now,
    endedAt: input.endedAt || now,
    durationSec: typeof input.durationSec === 'number' && input.durationSec > 0 ? input.durationSec : Math.max(15, lastSegmentEndSec),
    mediaStorageRef: input.mediaStorageRef?.trim() || undefined,
    transcriptRef: `tenants/${input.tenantId.trim()}/interactions/${interactionId}/segments`,
    languageSummary,
    processingStatus: 'received',
    consentMetadata: input.consentMetadata || {
      recordingNoticeProvided: true,
      consentStatus: 'captured',
      jurisdictionNote: 'India DPDP / Telecom Recording Notice',
    },
    isSandboxData: Boolean(input.isSandboxData),
    ingestedAt: now,
    updatedAt: now,
    retryCount: 0,
  };

  return { interaction, segments, idempotencyKey };
}
