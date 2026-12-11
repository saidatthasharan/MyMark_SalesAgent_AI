// ============================================================================
// MyMark Conversation Intelligence — MyMark CRM Integration Boundary (Adapter)
// Owns customer master lookups by verified ID and approved activity/summary
// publication into MyMark CRM. Does NOT duplicate CRM master-data ownership.
// ============================================================================

import crypto from 'crypto';
import {
  CorrelationResult,
  CrmCustomerRecord,
  CustomerIdentityClaim,
  ErpOperationalRecord,
  SentimentLabel,
} from '../../src/types/ci';
import { sandboxCrmErpConnector } from './sandboxCrmErp';

export interface CrmContactSummary {
  contactId: string;
  name: string;
  role: string;
  emailDomain: string;
  primary: boolean;
}

export interface CrmAccountContext {
  customer: CrmCustomerRecord;
  contacts: CrmContactSummary[];
  operationalRecords: ErpOperationalRecord[];
  sourceSystem: 'MyMark Sandbox CRM' | 'MyMark CRM';
  isSandbox: boolean;
}

export interface PublishInteractionSummaryInput {
  tenantId: string;
  interactionId: string;
  idempotencyKey: string;
  customerId?: string;
  accountId?: string;
  headline: string;
  executiveSummary: string;
  channel: string;
  occurredAt: string;
  evidenceIds: string[];
}

export interface PublishInteractionInsightsInput {
  tenantId: string;
  interactionId: string;
  idempotencyKey: string;
  customerId?: string;
  sentiment: SentimentLabel;
  issueCategory: string;
  keyFindings: string[];
  commitmentsSummary: string[];
  evidenceIds: string[];
}

export interface PublishApprovedActivityInput {
  tenantId: string;
  interactionId: string;
  idempotencyKey: string;
  customerId?: string;
  accountId?: string;
  activityType: 'interaction_summary' | 'follow_up_activity' | 'risk_signal' | 'commercial_signal';
  subject: string;
  body: string;
  assignedOwner?: string;
  approvedBy: string;
  evidenceIds: string[];
  policyDocIds: string[];
}

export interface CrmPublicationResult {
  externalReferenceId: string;
  destinationSystem: 'MyMark CRM (Sandbox)' | 'MyMark CRM';
  status: 'sandbox_delivered' | 'live_delivered';
  isSandbox: boolean;
  publishedAt: string;
  summary: string;
  idempotentReplay: boolean;
}

export interface MyMarkCrmAdapter {
  readonly isSandbox: boolean;
  readonly systemLabel: 'MyMark CRM (Sandbox)' | 'MyMark CRM';
  findCustomerByVerifiedId(tenantId: string, claims: CustomerIdentityClaim): CorrelationResult;
  getCustomerProfile(tenantId: string, customerId: string): CrmCustomerRecord | null;
  getContacts(tenantId: string, customerId: string): CrmContactSummary[];
  getAccountContext(tenantId: string, customerId: string): CrmAccountContext | null;
  publishInteractionSummary(input: PublishInteractionSummaryInput): CrmPublicationResult;
  publishInteractionInsights(input: PublishInteractionInsightsInput): CrmPublicationResult;
  publishApprovedActivity(input: PublishApprovedActivityInput): CrmPublicationResult;
}

/**
 * Sandbox MyMark CRM Adapter.
 * Uses the deterministic Sandbox CRM/ERP store, enforces idempotency on activity
 * publication, and always discloses `isSandbox: true`.
 */
export class SandboxMyMarkCrmAdapter implements MyMarkCrmAdapter {
  readonly isSandbox = true;
  readonly systemLabel = 'MyMark CRM (Sandbox)' as const;
  private publishedActivities = new Map<string, CrmPublicationResult>();

  findCustomerByVerifiedId(_tenantId: string, claims: CustomerIdentityClaim): CorrelationResult {
    return sandboxCrmErpConnector.correlateIdentity(claims);
  }

  getCustomerProfile(_tenantId: string, customerId: string): CrmCustomerRecord | null {
    return sandboxCrmErpConnector.getCustomerById(customerId);
  }

  getContacts(_tenantId: string, customerId: string): CrmContactSummary[] {
    const rec = sandboxCrmErpConnector.getCustomerById(customerId);
    if (!rec) return [];
    if (rec.contacts && rec.contacts.length > 0) return rec.contacts;
    return [
      {
        contactId: `CNT-${rec.customerId}`,
        name: rec.fullName,
        role: 'Primary Contact',
        emailDomain: rec.emailDomain,
        primary: true,
      },
    ];
  }

  getAccountContext(tenantId: string, customerId: string): CrmAccountContext | null {
    const customer = this.getCustomerProfile(tenantId, customerId);
    if (!customer) return null;
    const correlation = sandboxCrmErpConnector.correlateIdentity({ customerId });
    return {
      customer,
      contacts: this.getContacts(tenantId, customerId),
      operationalRecords: correlation.erpRecords,
      sourceSystem: 'MyMark Sandbox CRM',
      isSandbox: true,
    };
  }

  publishInteractionSummary(input: PublishInteractionSummaryInput): CrmPublicationResult {
    const key = `${input.tenantId}:summary:${input.idempotencyKey}`;
    const existing = this.publishedActivities.get(key);
    if (existing) {
      return { ...existing, idempotentReplay: true };
    }
    const refId = `SBX-CRM-SUM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const res: CrmPublicationResult = {
      externalReferenceId: refId,
      destinationSystem: 'MyMark CRM (Sandbox)',
      status: 'sandbox_delivered',
      isSandbox: true,
      publishedAt: new Date().toISOString(),
      summary: `Sandbox interaction summary ${refId} published to MyMark CRM (Sandbox) for ${input.customerId || 'unlinked account'} (${input.evidenceIds.length} evidence citations). No live CRM write occurred.`,
      idempotentReplay: false,
    };
    this.publishedActivities.set(key, res);
    return res;
  }

  publishInteractionInsights(input: PublishInteractionInsightsInput): CrmPublicationResult {
    const key = `${input.tenantId}:insights:${input.idempotencyKey}`;
    const existing = this.publishedActivities.get(key);
    if (existing) {
      return { ...existing, idempotentReplay: true };
    }
    const refId = `SBX-CRM-INS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const res: CrmPublicationResult = {
      externalReferenceId: refId,
      destinationSystem: 'MyMark CRM (Sandbox)',
      status: 'sandbox_delivered',
      isSandbox: true,
      publishedAt: new Date().toISOString(),
      summary: `Sandbox insight package ${refId} (${input.issueCategory}, sentiment: ${input.sentiment}) published to MyMark CRM (Sandbox). No live CRM write occurred.`,
      idempotentReplay: false,
    };
    this.publishedActivities.set(key, res);
    return res;
  }

  publishApprovedActivity(input: PublishApprovedActivityInput): CrmPublicationResult {
    const key = `${input.tenantId}:activity:${input.idempotencyKey}`;
    const existing = this.publishedActivities.get(key);
    if (existing) {
      return { ...existing, idempotentReplay: true };
    }
    const refId = `SBX-CRM-ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const res: CrmPublicationResult = {
      externalReferenceId: refId,
      destinationSystem: 'MyMark CRM (Sandbox)',
      status: 'sandbox_delivered',
      isSandbox: true,
      publishedAt: new Date().toISOString(),
      summary: `Approved CRM activity ${refId} (${input.activityType}) published to MyMark CRM (Sandbox) by ${input.approvedBy} for ${input.customerId || 'account pending verification'}. Live MyMark CRM requires API configuration.`,
      idempotentReplay: false,
    };
    this.publishedActivities.set(key, res);
    return res;
  }

  resetSandbox(): void {
    this.publishedActivities.clear();
  }
}

export const myMarkCrmAdapter = new SandboxMyMarkCrmAdapter();
