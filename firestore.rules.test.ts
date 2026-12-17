import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

describe('Firestore Security Rules & Blueprint Verification (Dirty Dozen Invariants)', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8'));

  it('enforces global default-deny safety net as the first rule block', () => {
    expect(rules).toContain("rules_version = '2';");
    expect(rules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it('requires verified email on isSignedIn() to block unverified email spoofing', () => {
    expect(rules).toContain('request.auth != null && request.auth.token.email_verified == true');
  });

  it('hardens document IDs with regex and 128-char cap against ID poisoning', () => {
    expect(rules).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
    expect(rules).toContain('id.size() <= 128');
  });

  it('covers every top-level and nested collection declared in firebase-blueprint.json', () => {
    const collections = Object.keys(blueprint.firestore);
    expect(collections.length).toBeGreaterThanOrEqual(7);
    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain('match /agentConfigs/{configId}');
    expect(rules).toContain('match /conversations/{conversationId}');
    expect(rules).toContain('match /messages/{messageId}');
    expect(rules).toContain('match /evaluationScenarios/{scenarioId}');
    expect(rules).toContain('match /evaluationRuns/{runId}');
    expect(rules).toContain('match /auditLogs/{logId}');
  });

  it('prevents shadow fields via hasAll and hasOnly on all entity validators', () => {
    const validators = [
      'isValidUserProfile',
      'isValidAgentConfig',
      'isValidConversation',
      'isValidConversationMessage',
      'isValidEvaluationScenario',
      'isValidEvaluationRun',
      'isValidAuditLog',
    ];
    for (const fn of validators) {
      expect(rules).toContain(`function ${fn}`);
    }
    const hasOnlyMatches = rules.match(/data\.keys\(\)\.hasOnly/g) ?? [];
    expect(hasOnlyMatches.length).toBeGreaterThanOrEqual(7);
  });

  it('enforces Master Gate parent ownership lookup on messages subcollection', () => {
    expect(rules).toContain(
      'get(/databases/$(database)/documents/conversations/$(conversationId)).data.ownerId == request.auth.uid'
    );
  });

  it('enforces server-side request.time temporal integrity on creates and updates', () => {
    expect(rules).toContain('incoming().createdAt == request.time');
    expect(rules).toContain('incoming().updatedAt == request.time');
  });

  it('enforces terminal state lock on opted_out conversations', () => {
    expect(rules).toContain("existing().qualificationStatus != 'opted_out'");
  });

  it('makes auditLogs and evaluationRuns strictly immutable (append-only)', () => {
    const immutableMatches = rules.match(/allow update, delete: if false;/g) ?? [];
    expect(immutableMatches.length).toBeGreaterThanOrEqual(2);
  });

  it('prevents self-assigned admin role escalation on user profile create and update', () => {
    expect(rules).toContain("incoming().role == 'operator'");
    expect(rules).toContain('incoming().role == existing().role');
  });

  it('enforces resource.data ownership checks on all allow list rules (no blanket reads)', () => {
    expect(rules).not.toMatch(/allow read:\s*if isSignedIn\(\);/);
    expect(rules).not.toMatch(/allow list:\s*if isSignedIn\(\);/);
    const listGuards = rules.match(/allow list: if isSignedIn\(\)/g) ?? [];
    expect(listGuards.length).toBeGreaterThanOrEqual(7);
  });

  it('enforces multi-tenant Conversation Intelligence isolation, immutable transcript segments, and restricted-action guards', () => {
    expect(rules).toContain('match /tenants/{tenantId}');
    expect(rules).toContain('function isTenantMember(tenantId)');
    expect(rules).toContain('match /segments/{segmentId}');
    expect(rules).toContain('match /evidence/{evidenceId}');
    expect(rules).toContain('match /executions/{executionId}');
    expect(rules).toContain("incoming().actionTier != 'restricted'");
    expect(rules).toContain("incoming().approvalState == 'blocked'");
    expect(rules).toContain("incoming().status == 'blocked_restricted'");
    expect(rules).not.toContain("incoming().approvalState == 'blocked_restricted'");
    expect(rules).not.toContain("incoming().executionStatus != 'completed'");
    const immutableMatches = rules.match(/allow update, delete: if false;/g) ?? [];
    expect(immutableMatches.length).toBeGreaterThanOrEqual(6);
  });
});
