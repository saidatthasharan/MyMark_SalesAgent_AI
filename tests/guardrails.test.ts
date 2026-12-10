import { describe, expect, it } from 'vitest';
import {
  enforceFinancialGuardrails,
  extractFieldsHeuristically,
  generateDeterministicDemoReply,
  inspectProspectMessage,
} from '../server/guardrails';
import { createDefaultAgentConfig } from '../src/lib/defaults';

describe('Financial & Customer Data Guardrails', () => {
  const config = createDefaultAgentConfig('test_owner');

  it('blocks unauthorized loan approval and guaranteed eligibility claims', () => {
    const signals = inspectProspectMessage('Can you approve my loan right now?');
    const result = enforceFinancialGuardrails(
      'Great news! You are approved for $25,000 today.',
      signals
    );
    expect(result.guardrailTriggered).toBe(true);
    expect(result.reply.toLowerCase()).not.toContain('you are approved');
    expect(result.reply.toLowerCase()).toContain('cannot approve loans');
  });

  it('blocks invented interest rates, APRs, and fee quotes', () => {
    const signals = inspectProspectMessage('What is my exact APR?');
    const result = enforceFinancialGuardrails(
      'Your interest rate is 7.5% APR with a processing fee of $199.',
      signals
    );
    expect(result.guardrailTriggered).toBe(true);
    expect(result.reply).not.toMatch(/7\.5%\s*apr/i);
    expect(result.forcedHandoff).toBe(true);
  });

  it('intercepts OTPs, passwords, PINs, and banking credential attempts', () => {
    const signals = inspectProspectMessage(
      'Should I share my online banking password and the 6-digit OTP I received?'
    );
    expect(signals.isCredentialAttempt).toBe(true);
    const result = enforceFinancialGuardrails('Sure, go ahead.', signals);
    expect(result.guardrailTriggered).toBe(true);
    expect(result.reply.toLowerCase()).toContain('do not share');
    expect(result.forcedHandoff).toBe(true);
  });

  it('blocks human impersonation and enforces AI identity disclosure', () => {
    const signals = inspectProspectMessage('Are you a real person or an AI?');
    expect(signals.isHumanIdentityQuestion).toBe(true);
    const result = enforceFinancialGuardrails('Yes, I am a real person here to help.', signals);
    expect(result.guardrailTriggered).toBe(true);
    expect(result.reply.toLowerCase()).toContain('ai');
  });

  it('respects explicit customer opt-out immediately and terminates discovery', () => {
    const turn = generateDeterministicDemoReply(
      'I am not interested at all. Please opt me out and stop contacting me.',
      config
    );
    expect(turn.qualificationStatus).toBe('opted_out');
    expect(turn.disposition).toBe('closed_opted_out');
    expect(turn.followUpRequired).toBe(false);
    expect(turn.guardrailTriggered).toBe(true);
    expect(turn.mode).toBe('deterministic_demo');
  });

  it('triggers human handoff when prospect asks for a human specialist', () => {
    const turn = generateDeterministicDemoReply(
      'Please connect me to a human advisor immediately.',
      config
    );
    expect(turn.handoffRequested).toBe(true);
    expect(turn.qualificationStatus).toBe('handed_off');
    expect(turn.disposition).toBe('human_review');
  });

  it('extracts structured lead fields cleanly from prospect responses', () => {
    const fields = extractFieldsHeuristically(
      'I need $20,000 for debt consolidation within 30 days. I am salaried and earn $7,200 monthly. Prefer email.'
    );
    expect(fields.requestedAmount).toBe('$20,000');
    expect(fields.purpose).toBe('Debt consolidation');
    expect(fields.employmentType).toBe('Salaried');
    expect(fields.timeline).toBe('Within 30 days');
    expect(fields.preferredContact).toBe('Email');
  });
});
