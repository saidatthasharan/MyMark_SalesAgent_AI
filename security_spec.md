# Security Specification — MyMark Sales Agent AI (Firestore Rules TDD)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every unmatched path in Firestore is unconditionally denied (`allow read, write: if false`).
2. **Verified Identity Gate**: Every read and write requires an authenticated user with a verified email (`request.auth != null && request.auth.token.email_verified == true`).
3. **Strict PII Isolation**: User profiles (`/users/{userId}`) and lead conversation records (`/conversations/{conversationId}` containing `leadContact`) are readable only by their owner or a verified bootstrapped administrator. Blanket `isSignedIn()` reads are prohibited.
4. **Master Gate Relational Sync**: Every message in `/conversations/{conversationId}/messages/{messageId}` verifies existence and ownership of its parent `/conversations/{conversationId}` document via `get()`.
5. **Anti-Update-Gap & Strict Keys**: Every `create` verifies exact `hasAll` + `hasOnly` keys; every `update` runs the full `isValid[Entity](incoming())` helper AND constrains changed fields via `affectedKeys().hasOnly(...)` while protecting immutable fields (`ownerId`, `createdAt`, `role`).
6. **Temporal Integrity**: All `createdAt` (on create) and `updatedAt` (on update) fields MUST equal `request.time`.
7. **Immutable Audit & Evaluation History**: `/auditLogs/{logId}` and `/evaluationRuns/{runId}` are append-only (`allow update, delete: if false`).
8. **Path Variable Hardening**: Single-document operations validate document IDs against `^[a-zA-Z0-9_\-]+$` with max length 128.
9. **Terminal State Protection**: Conversations that have reached `qualificationStatus == 'opted_out'` cannot be reopened to active qualification by non-admin operators.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Create**: Creating `/conversations/conv-1` with `ownerId: "victim-uid"` while authenticated as `"attacker-uid"`.
2. **Self-Assigned Admin Role Escalation**: Creating `/users/attacker-uid` with `role: "admin"` using a non-admin email.
3. **Role Privilege Escalation on Update**: Updating `/users/operator-uid` to change `role` from `"operator"` to `"admin"`.
4. **Shadow Field Injection (Ghost Field)**: Creating `/agentConfigs/cfg-1` with an extra undeclared property `isSuperApproved: true`.
5. **Path ID Poisoning**: Creating `/conversations/bad..id$with%spaces` or an ID exceeding 128 characters.
6. **Client Timestamp Forgery**: Creating `/conversations/conv-2` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` (`request.time`).
7. **Orphaned Subcollection Write**: Creating `/conversations/nonexistent-parent/messages/msg-1` when the parent conversation does not exist or belongs to another user.
8. **Cross-Tenant PII Read**: Attempting `get` on `/conversations/victim-conv` or `/users/victim-uid` as another authenticated user.
9. **Unverified Email Admin Spoof**: Accessing admin-guarded records with admin email string but `email_verified: false`.
10. **Value Poisoning & Payload Exhaustion**: Updating `summary` on `/conversations/conv-1` with a 5,000-character string (exceeding `maxLength: 2000`) or an array exceeding 15 `objections`.
11. **Terminal State Violation**: Updating a conversation whose existing `qualificationStatus` is `'opted_out'` back to `'qualifying'`.
12. **Audit Log Tampering**: Attempting `update` or `delete` on `/auditLogs/log-1`.
