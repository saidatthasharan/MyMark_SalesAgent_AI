# Database Schema — MyMark Sales Agent AI

Cloud Firestore schema synchronized with `firebase-blueprint.json` and enforced by `firestore.rules` (database ID configured in `firebase-applet-config.json`).

## Collections

1. **`/users/{userId}` (`UserProfile`)**
   - Owner-isolated profile & workspace preferences (`uid`, `displayName`, `email`, `role`, `workspaceName`, `compactDensity`, `autoSummarize`, `retentionDays`, `createdAt`, `updatedAt`).
   - Role escalation blocked in rules (`role` immutable for non-admins; only verified admin email can bootstrap `admin`).
2. **`/agentConfigs/{configId}` (`AgentConfig`)**
   - Active agent configuration (`ownerId`, `name`, `roleTitle`, `tone`, `supportedLanguages` [<=10], `openingMessage`, `qualificationQuestions` [<=15], `knowledgeSources` [<=15], `guardrails` [<=20], `escalationRules` [<=15], `modelName`, `simulationNoticeEnabled`, `createdAt`, `updatedAt`).
3. **`/conversations/{conversationId}` (`Conversation`)**
   - Lead & qualification record (`ownerId`, `leadName`, `leadCompany`, `leadContact`, `channel`, `scenarioDomain`, `qualificationStatus`, `disposition`, `followUpRequired`, `followUpNote`, `intentDetected`, `objections` [<=15], `extractedFields`, `handoffRequested`, `handoffReason`, `summary`, `messageCount`, `isDemoMode`, `createdAt`, `updatedAt`).
   - Terminal state lock prevents reopening conversations once `qualificationStatus == 'opted_out'`.
4. **`/conversations/{conversationId}/messages/{messageId}` (`ConversationMessage`)**
   - Message subcollection validated by Master Gate parent lookup (`ownerId`, `conversationId`, `role`, `content`, `detectedIntent`, `detectedObjection`, `guardrailTriggered`, `guardrailNote`, `latencyMs`, `modelUsed`, `createdAt`). Immutable once written.
5. **`/evaluationScenarios/{scenarioId}` (`EvaluationScenario`)**
   - Evaluation Lab test definitions (`ownerId`, `title`, `category`, `description`, `prospectPrompts` [<=8], `expectedBehaviors` [<=10], `forbiddenBehaviors` [<=10], `createdAt`, `updatedAt`).
6. **`/evaluationRuns/{runId}` (`EvaluationRun`)**
   - Immutable execution reports (`ownerId`, `scenarioId`, `scenarioTitle`, `category`, `status`, `guardrailPassed`, `overallScore`, `summary`, `transcriptExcerpt`, `checks` [<=12], `modelUsed`, `createdAt`).
7. **`/auditLogs/{logId}` (`AuditLog`)**
   - Append-only operational audit trail (`ownerId`, `actorEmail`, `action`, `targetType`, `targetId`, `detail`, `createdAt`).
