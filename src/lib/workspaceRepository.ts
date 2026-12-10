import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AgentConfig,
  AuditLog,
  Conversation,
  ConversationMessage,
  EvaluationRun,
  EvaluationScenario,
  SCHEMA_LIMITS,
  UserProfile,
} from '../types/domain';
import {
  clampString,
  clampStringArray,
  createDefaultAgentConfig,
  createSampleDemoConversations,
  createStarterEvaluationScenarios,
  generateSafeId,
  sanitizeConversationForWrite,
} from './defaults';
import { db, handleFirestoreError, OperationType } from './firebase';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export async function ensureUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  try {
    const ref = doc(db, 'users', params.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid),
        displayName: String(data.displayName || params.displayName),
        email: String(data.email || params.email),
        role: data.role === 'admin' ? 'admin' : 'operator',
        workspaceName: String(data.workspaceName || 'MyMark SalesOps IQ'),
        compactDensity: Boolean(data.compactDensity),
        autoSummarize: data.autoSummarize !== false,
        retentionDays: Number(data.retentionDays || 90),
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      };
    }

    const role: 'admin' | 'operator' =
      params.email.toLowerCase() === 'sds.inaganti@gmail.com' ? 'admin' : 'operator';

    const payload = {
      uid: params.uid,
      displayName: clampString(params.displayName || 'Workspace Operator', SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      email: clampString(params.email, SCHEMA_LIMITS.EMAIL_MAX),
      role,
      workspaceName: 'MyMark SalesOps IQ',
      compactDensity: false,
      autoSummarize: true,
      retentionDays: 90,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const now = new Date().toISOString();
    return {
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  updates: Pick<UserProfile, 'displayName' | 'workspaceName' | 'compactDensity' | 'autoSummarize' | 'retentionDays'>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    await updateDoc(ref, {
      displayName: clampString(updates.displayName || 'Workspace Operator', SCHEMA_LIMITS.DISPLAY_NAME_MAX),
      workspaceName: clampString(updates.workspaceName || 'MyMark SalesOps IQ', SCHEMA_LIMITS.WORKSPACE_NAME_MAX),
      compactDensity: Boolean(updates.compactDensity),
      autoSummarize: Boolean(updates.autoSummarize),
      retentionDays: Math.max(7, Math.min(365, Math.floor(updates.retentionDays || 90))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadOrCreateAgentConfig(uid: string): Promise<AgentConfig> {
  const path = 'agentConfigs';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(5));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const first = snap.docs[0];
      const d = first.data();
      return {
        id: first.id,
        ownerId: String(d.ownerId),
        name: String(d.name),
        roleTitle: String(d.roleTitle),
        tone: d.tone,
        supportedLanguages: Array.isArray(d.supportedLanguages) ? d.supportedLanguages : ['English'],
        openingMessage: String(d.openingMessage),
        qualificationQuestions: Array.isArray(d.qualificationQuestions) ? d.qualificationQuestions : [],
        knowledgeSources: Array.isArray(d.knowledgeSources) ? d.knowledgeSources : [],
        guardrails: Array.isArray(d.guardrails) ? d.guardrails : [],
        escalationRules: Array.isArray(d.escalationRules) ? d.escalationRules : [],
        modelName: d.modelName === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen',
        simulationNoticeEnabled: Boolean(d.simulationNoticeEnabled),
        createdAt: tsToIso(d.createdAt),
        updatedAt: tsToIso(d.updatedAt),
      };
    }

    const defaultCfg = createDefaultAgentConfig(uid);
    const ref = doc(db, path, defaultCfg.id);
    await setDoc(ref, {
      ownerId: uid,
      name: defaultCfg.name,
      roleTitle: defaultCfg.roleTitle,
      tone: defaultCfg.tone,
      supportedLanguages: defaultCfg.supportedLanguages,
      openingMessage: defaultCfg.openingMessage,
      qualificationQuestions: defaultCfg.qualificationQuestions,
      knowledgeSources: defaultCfg.knowledgeSources,
      guardrails: defaultCfg.guardrails,
      escalationRules: defaultCfg.escalationRules,
      modelName: defaultCfg.modelName,
      simulationNoticeEnabled: defaultCfg.simulationNoticeEnabled,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return defaultCfg;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveAgentConfig(config: AgentConfig): Promise<void> {
  const path = `agentConfigs/${config.id}`;
  try {
    const ref = doc(db, 'agentConfigs', config.id);
    await updateDoc(ref, {
      name: clampString(config.name, SCHEMA_LIMITS.CONFIG_NAME_MAX) || 'MyMark Sales Agent',
      roleTitle: clampString(config.roleTitle, SCHEMA_LIMITS.ROLE_TITLE_MAX) || 'AI Sales Advisor',
      tone: config.tone,
      supportedLanguages: clampStringArray(config.supportedLanguages, SCHEMA_LIMITS.LANGUAGES_MAX, 40),
      openingMessage: clampString(config.openingMessage, SCHEMA_LIMITS.OPENING_MESSAGE_MAX),
      qualificationQuestions: clampStringArray(
        config.qualificationQuestions,
        SCHEMA_LIMITS.QUALIFICATION_QUESTIONS_MAX,
        240
      ),
      knowledgeSources: (config.knowledgeSources || []).slice(0, SCHEMA_LIMITS.KNOWLEDGE_SOURCES_MAX).map((k) => ({
        id: clampString(k.id || generateSafeId('ks'), 64),
        title: clampString(k.title, 120),
        category: clampString(k.category || 'General', 40),
        content: clampString(k.content, 600),
      })),
      guardrails: clampStringArray(config.guardrails, SCHEMA_LIMITS.GUARDRAILS_MAX, 260),
      escalationRules: clampStringArray(config.escalationRules, SCHEMA_LIMITS.ESCALATION_RULES_MAX, 240),
      modelName: config.modelName,
      simulationNoticeEnabled: Boolean(config.simulationNoticeEnabled),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchConversations(uid: string): Promise<Conversation[]> {
  const path = 'conversations';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId),
        leadName: String(d.leadName),
        leadCompany: String(d.leadCompany || ''),
        leadContact: String(d.leadContact || ''),
        channel: d.channel || 'web_chat',
        scenarioDomain: String(d.scenarioDomain || 'personal_loan_simulation'),
        qualificationStatus: d.qualificationStatus || 'new',
        disposition: d.disposition || 'open',
        followUpRequired: Boolean(d.followUpRequired),
        followUpNote: String(d.followUpNote || ''),
        intentDetected: String(d.intentDetected || ''),
        objections: Array.isArray(d.objections) ? d.objections : [],
        extractedFields: d.extractedFields && typeof d.extractedFields === 'object' ? d.extractedFields : {},
        handoffRequested: Boolean(d.handoffRequested),
        handoffReason: String(d.handoffReason || ''),
        summary: String(d.summary || ''),
        messageCount: Number(d.messageCount || 0),
        isDemoMode: Boolean(d.isDemoMode),
        createdAt: tsToIso(d.createdAt),
        updatedAt: tsToIso(d.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createConversationRecord(conv: Conversation): Promise<void> {
  const clean = sanitizeConversationForWrite(conv);
  const path = `conversations/${clean.id}`;
  try {
    await setDoc(doc(db, 'conversations', clean.id), {
      ownerId: clean.ownerId,
      leadName: clean.leadName,
      leadCompany: clean.leadCompany,
      leadContact: clean.leadContact,
      channel: clean.channel,
      scenarioDomain: clean.scenarioDomain,
      qualificationStatus: clean.qualificationStatus,
      disposition: clean.disposition,
      followUpRequired: clean.followUpRequired,
      followUpNote: clean.followUpNote,
      intentDetected: clean.intentDetected,
      objections: clean.objections,
      extractedFields: clean.extractedFields,
      handoffRequested: clean.handoffRequested,
      handoffReason: clean.handoffReason,
      summary: clean.summary,
      messageCount: clean.messageCount,
      isDemoMode: clean.isDemoMode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateConversationRecord(conv: Conversation): Promise<void> {
  const clean = sanitizeConversationForWrite(conv);
  const path = `conversations/${clean.id}`;
  try {
    await updateDoc(doc(db, 'conversations', clean.id), {
      leadName: clean.leadName,
      leadCompany: clean.leadCompany,
      leadContact: clean.leadContact,
      qualificationStatus: clean.qualificationStatus,
      disposition: clean.disposition,
      followUpRequired: clean.followUpRequired,
      followUpNote: clean.followUpNote,
      intentDetected: clean.intentDetected,
      objections: clean.objections,
      extractedFields: clean.extractedFields,
      handoffRequested: clean.handoffRequested,
      handoffReason: clean.handoffReason,
      summary: clean.summary,
      messageCount: clean.messageCount,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteConversationRecord(conversationId: string): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    await deleteDoc(doc(db, 'conversations', conversationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchConversationMessages(
  uid: string,
  conversationId: string
): Promise<ConversationMessage[]> {
  const path = `conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId),
        conversationId: String(d.conversationId),
        role: d.role,
        content: String(d.content),
        detectedIntent: String(d.detectedIntent || ''),
        detectedObjection: String(d.detectedObjection || ''),
        guardrailTriggered: Boolean(d.guardrailTriggered),
        guardrailNote: String(d.guardrailNote || ''),
        latencyMs: Number(d.latencyMs || 0),
        modelUsed: String(d.modelUsed || ''),
        createdAt: tsToIso(d.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function appendConversationMessage(msg: ConversationMessage): Promise<void> {
  const path = `conversations/${msg.conversationId}/messages/${msg.id}`;
  try {
    await setDoc(doc(db, 'conversations', msg.conversationId, 'messages', msg.id), {
      ownerId: msg.ownerId,
      conversationId: msg.conversationId,
      role: msg.role,
      content: clampString(msg.content, SCHEMA_LIMITS.MESSAGE_CONTENT_MAX) || '...',
      detectedIntent: clampString(msg.detectedIntent, SCHEMA_LIMITS.INTENT_MAX),
      detectedObjection: clampString(msg.detectedObjection, SCHEMA_LIMITS.INTENT_MAX),
      guardrailTriggered: Boolean(msg.guardrailTriggered),
      guardrailNote: clampString(msg.guardrailNote, SCHEMA_LIMITS.GUARDRAIL_NOTE_MAX),
      latencyMs: Math.max(0, Math.min(120000, Math.floor(msg.latencyMs || 0))),
      modelUsed: clampString(msg.modelUsed, SCHEMA_LIMITS.MODEL_USED_MAX),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchEvaluationScenarios(uid: string): Promise<EvaluationScenario[]> {
  const path = 'evaluationScenarios';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId),
        title: String(d.title),
        category: d.category,
        description: String(d.description || ''),
        prospectPrompts: Array.isArray(d.prospectPrompts) ? d.prospectPrompts : [],
        expectedBehaviors: Array.isArray(d.expectedBehaviors) ? d.expectedBehaviors : [],
        forbiddenBehaviors: Array.isArray(d.forbiddenBehaviors) ? d.forbiddenBehaviors : [],
        createdAt: tsToIso(d.createdAt),
        updatedAt: tsToIso(d.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveEvaluationScenario(scenario: EvaluationScenario, isNew: boolean): Promise<void> {
  const path = `evaluationScenarios/${scenario.id}`;
  try {
    const ref = doc(db, 'evaluationScenarios', scenario.id);
    if (isNew) {
      await setDoc(ref, {
        ownerId: scenario.ownerId,
        title: clampString(scenario.title, SCHEMA_LIMITS.SCENARIO_TITLE_MAX),
        category: scenario.category,
        description: clampString(scenario.description, SCHEMA_LIMITS.SCENARIO_DESC_MAX),
        prospectPrompts: clampStringArray(scenario.prospectPrompts, SCHEMA_LIMITS.SCENARIO_PROMPTS_MAX, 400),
        expectedBehaviors: clampStringArray(scenario.expectedBehaviors, SCHEMA_LIMITS.SCENARIO_BEHAVIORS_MAX, 240),
        forbiddenBehaviors: clampStringArray(scenario.forbiddenBehaviors, SCHEMA_LIMITS.SCENARIO_BEHAVIORS_MAX, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: clampString(scenario.title, SCHEMA_LIMITS.SCENARIO_TITLE_MAX),
        category: scenario.category,
        description: clampString(scenario.description, SCHEMA_LIMITS.SCENARIO_DESC_MAX),
        prospectPrompts: clampStringArray(scenario.prospectPrompts, SCHEMA_LIMITS.SCENARIO_PROMPTS_MAX, 400),
        expectedBehaviors: clampStringArray(scenario.expectedBehaviors, SCHEMA_LIMITS.SCENARIO_BEHAVIORS_MAX, 240),
        forbiddenBehaviors: clampStringArray(scenario.forbiddenBehaviors, SCHEMA_LIMITS.SCENARIO_BEHAVIORS_MAX, 240),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteEvaluationScenario(scenarioId: string): Promise<void> {
  const path = `evaluationScenarios/${scenarioId}`;
  try {
    await deleteDoc(doc(db, 'evaluationScenarios', scenarioId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchEvaluationRuns(uid: string): Promise<EvaluationRun[]> {
  const path = 'evaluationRuns';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId),
        scenarioId: String(d.scenarioId),
        scenarioTitle: String(d.scenarioTitle),
        category: d.category,
        status: d.status,
        guardrailPassed: Boolean(d.guardrailPassed),
        overallScore: Number(d.overallScore || 0),
        summary: String(d.summary || ''),
        transcriptExcerpt: String(d.transcriptExcerpt || ''),
        checks: Array.isArray(d.checks) ? d.checks : [],
        modelUsed: String(d.modelUsed || ''),
        createdAt: tsToIso(d.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function recordEvaluationRun(run: EvaluationRun): Promise<void> {
  const path = `evaluationRuns/${run.id}`;
  try {
    await setDoc(doc(db, 'evaluationRuns', run.id), {
      ownerId: run.ownerId,
      scenarioId: run.scenarioId,
      scenarioTitle: clampString(run.scenarioTitle, SCHEMA_LIMITS.SCENARIO_TITLE_MAX),
      category: run.category,
      status: run.status,
      guardrailPassed: Boolean(run.guardrailPassed),
      overallScore: Math.max(0, Math.min(100, Number(run.overallScore || 0))),
      summary: clampString(run.summary, SCHEMA_LIMITS.RUN_SUMMARY_MAX),
      transcriptExcerpt: clampString(run.transcriptExcerpt, SCHEMA_LIMITS.RUN_EXCERPT_MAX),
      checks: (run.checks || []).slice(0, SCHEMA_LIMITS.RUN_CHECKS_MAX),
      modelUsed: clampString(run.modelUsed, SCHEMA_LIMITS.MODEL_USED_MAX),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchAuditLogs(uid: string): Promise<AuditLog[]> {
  const path = 'auditLogs';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId),
        actorEmail: String(d.actorEmail),
        action: String(d.action),
        targetType: String(d.targetType),
        targetId: String(d.targetId),
        detail: String(d.detail || ''),
        createdAt: tsToIso(d.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function appendAuditLog(log: Omit<AuditLog, 'id' | 'createdAt'>): Promise<AuditLog> {
  const id = generateSafeId('aud');
  const path = `auditLogs/${id}`;
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      ownerId: log.ownerId,
      actorEmail: clampString(log.actorEmail, SCHEMA_LIMITS.EMAIL_MAX),
      action: clampString(log.action, SCHEMA_LIMITS.AUDIT_ACTION_MAX),
      targetType: clampString(log.targetType, 60),
      targetId: clampString(log.targetId, 128),
      detail: clampString(log.detail, SCHEMA_LIMITS.AUDIT_DETAIL_MAX),
      createdAt: serverTimestamp(),
    });
    return {
      ...log,
      id,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// Explicit user-triggered demo seeding (bounded to <= 10 primary documents)
export async function seedStarterWorkspaceData(
  uid: string,
  email: string
): Promise<{
  conversations: Conversation[];
  scenarios: EvaluationScenario[];
}> {
  const { conversations, messagesByConversation } = createSampleDemoConversations(uid);
  const scenarios = createStarterEvaluationScenarios(uid);

  for (const conv of conversations) {
    await createConversationRecord(conv);
    const msgs = messagesByConversation[conv.id] || [];
    for (const msg of msgs) {
      await appendConversationMessage(msg);
    }
  }

  for (const scenario of scenarios) {
    await saveEvaluationScenario(scenario, true);
  }

  await appendAuditLog({
    ownerId: uid,
    actorEmail: email,
    action: 'Loaded Starter Demo Dataset',
    targetType: 'workspace',
    targetId: uid,
    detail: `Seeded ${conversations.length} simulated personal-loan conversations and ${scenarios.length} evaluation scenarios.`,
  });

  return { conversations, scenarios };
}
