import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AgentConfig,
  AuditLog,
  Conversation,
  ConversationMessage,
  EvaluationRun,
  EvaluationScenario,
  HealthStatus,
  UserProfile,
} from '../types/domain';
import {
  createDefaultAgentConfig,
  createSampleDemoConversations,
  createStarterEvaluationScenarios,
  generateSafeId,
} from '../lib/defaults';
import { fetchServerHealth } from '../lib/apiClient';
import {
  auth,
  FirestoreConnectionState,
  signInWithGoogle,
  signOutUser,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  appendAuditLog,
  appendConversationMessage,
  createConversationRecord,
  deleteConversationRecord,
  deleteEvaluationScenario,
  ensureUserProfile,
  fetchAuditLogs,
  fetchConversationMessages,
  fetchConversations,
  fetchEvaluationRuns,
  fetchEvaluationScenarios,
  loadOrCreateAgentConfig,
  recordEvaluationRun,
  saveAgentConfig,
  saveEvaluationScenario,
  seedStarterWorkspaceData,
  updateConversationRecord,
  updateUserProfileSettings,
} from '../lib/workspaceRepository';

export type PersistenceMode = 'firestore' | 'session_local';

interface WorkspaceContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  persistenceMode: PersistenceMode;
  enteredSessionPreview: boolean;
  loadingData: boolean;
  dataError: string | null;
  health: HealthStatus | null;
  firestoreState: FirestoreConnectionState;

  agentConfig: AgentConfig;
  conversations: Conversation[];
  messagesByConversation: Record<string, ConversationMessage[]>;
  evaluationScenarios: EvaluationScenario[];
  evaluationRuns: EvaluationRun[];
  auditLogs: AuditLog[];

  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  enterLocalPreview: () => void;
  refreshHealth: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  clearError: () => void;

  persistAgentConfig: (next: AgentConfig) => Promise<void>;
  createConversation: (conv: Conversation, initialMessages?: ConversationMessage[]) => Promise<void>;
  updateConversation: (conv: Conversation) => Promise<void>;
  removeConversation: (conversationId: string) => Promise<void>;
  loadMessages: (conversationId: string) => Promise<ConversationMessage[]>;
  addMessage: (msg: ConversationMessage) => Promise<void>;

  upsertScenario: (scenario: EvaluationScenario, isNew: boolean) => Promise<void>;
  removeScenario: (scenarioId: string) => Promise<void>;
  addEvaluationRun: (run: EvaluationRun) => Promise<void>;
  saveUserSettings: (
    updates: Pick<UserProfile, 'displayName' | 'workspaceName' | 'compactDensity' | 'autoSummarize' | 'retentionDays'>
  ) => Promise<void>;
  logAudit: (action: string, targetType: string, targetId: string, detail: string) => Promise<void>;
  loadStarterDataset: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const LOCAL_UID = 'local_session_operator';

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [enteredSessionPreview, setEnteredSessionPreview] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [firestoreState, setFirestoreState] = useState<FirestoreConnectionState>('checking');

  const [agentConfig, setAgentConfig] = useState<AgentConfig>(() =>
    createDefaultAgentConfig(LOCAL_UID)
  );
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messagesByConversation, setMessagesByConversation] = useState<
    Record<string, ConversationMessage[]>
  >({});
  const [evaluationScenarios, setEvaluationScenarios] = useState<EvaluationScenario[]>(() =>
    createStarterEvaluationScenarios(LOCAL_UID)
  );
  const [evaluationRuns, setEvaluationRuns] = useState<EvaluationRun[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const persistenceMode: PersistenceMode = user ? 'firestore' : 'session_local';

  const refreshHealth = useCallback(async () => {
    try {
      const [srv, fsState] = await Promise.all([
        fetchServerHealth(),
        testFirestoreConnection(),
      ]);
      setHealth(srv);
      setFirestoreState(fsState);
    } catch (err) {
      setHealth({
        status: 'degraded',
        timestamp: new Date().toISOString(),
        version: '0.9.0',
        geminiConfigured: false,
        defaultModel: 'gemini-4-hydrogen',
        environment: 'unknown',
      });
      setDataError(err instanceof Error ? err.message : 'Unable to reach backend API server.');
    }
  }, []);

  const loadFirestoreWorkspace = useCallback(async (firebaseUser: User) => {
    setLoadingData(true);
    setDataError(null);
    try {
      const userProfile = await ensureUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || 'operator@mymark.local',
        displayName: firebaseUser.displayName || 'Workspace Operator',
      });
      setProfile(userProfile);

      const [cfg, convs, scenarios, runs, logs] = await Promise.all([
        loadOrCreateAgentConfig(firebaseUser.uid),
        fetchConversations(firebaseUser.uid),
        fetchEvaluationScenarios(firebaseUser.uid),
        fetchEvaluationRuns(firebaseUser.uid),
        fetchAuditLogs(firebaseUser.uid),
      ]);

      setAgentConfig(cfg);
      setConversations(convs);
      setEvaluationScenarios(
        scenarios.length > 0 ? scenarios : createStarterEvaluationScenarios(firebaseUser.uid)
      );
      setEvaluationRuns(runs);
      setAuditLogs(logs);
      setMessagesByConversation({});
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : 'Failed to load workspace data from Firestore.'
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setEnteredSessionPreview(false);
        void loadFirestoreWorkspace(nextUser);
      } else {
        setProfile(null);
      }
    });
    return unsub;
  }, [loadFirestoreWorkspace, refreshHealth]);

  const signIn = useCallback(async () => {
    setDataError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setDataError(msg);
      }
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutUser();
    setProfile(null);
    setConversations([]);
    setMessagesByConversation({});
    setEvaluationRuns([]);
    setAuditLogs([]);
    setEnteredSessionPreview(false);
  }, []);

  const enterLocalPreview = useCallback(() => {
    setEnteredSessionPreview(true);
    const now = new Date().toISOString();
    setProfile({
      uid: LOCAL_UID,
      displayName: 'Local Evaluation Operator',
      email: 'session-preview@mymark.local',
      role: 'operator',
      workspaceName: 'MyMark SalesOps IQ (Session Preview)',
      compactDensity: false,
      autoSummarize: true,
      retentionDays: 90,
      createdAt: now,
      updatedAt: now,
    });
    setAgentConfig(createDefaultAgentConfig(LOCAL_UID));
    setEvaluationScenarios(createStarterEvaluationScenarios(LOCAL_UID));
    setAuditLogs([
      {
        id: generateSafeId('aud'),
        ownerId: LOCAL_UID,
        actorEmail: 'session-preview@mymark.local',
        action: 'Started Local Evaluation Session',
        targetType: 'workspace',
        targetId: LOCAL_UID,
        detail: 'Running in non-persistent session preview. Sign in with Google to persist to Firestore.',
        createdAt: now,
      },
    ]);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    await refreshHealth();
    if (user) {
      await loadFirestoreWorkspace(user);
    }
  }, [loadFirestoreWorkspace, refreshHealth, user]);

  const logAudit = useCallback(
    async (action: string, targetType: string, targetId: string, detail: string) => {
      const ownerId = user?.uid || LOCAL_UID;
      const actorEmail = user?.email || 'session-preview@mymark.local';
      if (user) {
        const saved = await appendAuditLog({
          ownerId,
          actorEmail,
          action,
          targetType,
          targetId,
          detail,
        });
        setAuditLogs((prev) => [saved, ...prev].slice(0, 50));
      } else {
        const localLog: AuditLog = {
          id: generateSafeId('aud'),
          ownerId,
          actorEmail,
          action,
          targetType,
          targetId,
          detail,
          createdAt: new Date().toISOString(),
        };
        setAuditLogs((prev) => [localLog, ...prev].slice(0, 50));
      }
    },
    [user]
  );

  const persistAgentConfig = useCallback(
    async (next: AgentConfig) => {
      const updated = { ...next, updatedAt: new Date().toISOString() };
      if (user) {
        await saveAgentConfig(updated);
      }
      setAgentConfig(updated);
      await logAudit(
        'Updated Agent Configuration',
        'agentConfig',
        updated.id,
        `Saved agent "${updated.name}" (${updated.modelName}, tone: ${updated.tone}).`
      );
    },
    [logAudit, user]
  );

  const createConversation = useCallback(
    async (conv: Conversation, initialMessages: ConversationMessage[] = []) => {
      if (user) {
        await createConversationRecord(conv);
        for (const msg of initialMessages) {
          await appendConversationMessage(msg);
        }
      }
      setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
      if (initialMessages.length > 0) {
        setMessagesByConversation((prev) => ({ ...prev, [conv.id]: initialMessages }));
      }
      await logAudit(
        'Initiated Conversation',
        'conversation',
        conv.id,
        `Created ${conv.isDemoMode ? 'deterministic demo' : 'live Gemini'} session for ${conv.leadName}.`
      );
    },
    [logAudit, user]
  );

  const updateConversation = useCallback(
    async (conv: Conversation) => {
      const stamped = { ...conv, updatedAt: new Date().toISOString() };
      if (user) {
        await updateConversationRecord(stamped);
      }
      setConversations((prev) => prev.map((c) => (c.id === stamped.id ? stamped : c)));
    },
    [user]
  );

  const removeConversation = useCallback(
    async (conversationId: string) => {
      if (user) {
        await deleteConversationRecord(conversationId);
      }
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      setMessagesByConversation((prev) => {
        const next = { ...prev };
        delete next[conversationId];
        return next;
      });
      await logAudit(
        'Deleted Conversation',
        'conversation',
        conversationId,
        'Removed lead conversation record from workspace.'
      );
    },
    [logAudit, user]
  );

  const loadMessages = useCallback(
    async (conversationId: string): Promise<ConversationMessage[]> => {
      if (messagesByConversation[conversationId]) {
        return messagesByConversation[conversationId];
      }
      if (!user) return [];
      const fetched = await fetchConversationMessages(user.uid, conversationId);
      setMessagesByConversation((prev) => ({ ...prev, [conversationId]: fetched }));
      return fetched;
    },
    [messagesByConversation, user]
  );

  const addMessage = useCallback(
    async (msg: ConversationMessage) => {
      if (user) {
        await appendConversationMessage(msg);
      }
      setMessagesByConversation((prev) => ({
        ...prev,
        [msg.conversationId]: [...(prev[msg.conversationId] || []), msg],
      }));
    },
    [user]
  );

  const upsertScenario = useCallback(
    async (scenario: EvaluationScenario, isNew: boolean) => {
      const stamped = { ...scenario, updatedAt: new Date().toISOString() };
      if (user) {
        await saveEvaluationScenario(stamped, isNew);
      }
      setEvaluationScenarios((prev) =>
        isNew ? [stamped, ...prev] : prev.map((s) => (s.id === stamped.id ? stamped : s))
      );
      await logAudit(
        isNew ? 'Created Evaluation Scenario' : 'Updated Evaluation Scenario',
        'evaluationScenario',
        stamped.id,
        `Saved scenario "${stamped.title}" (${stamped.category}).`
      );
    },
    [logAudit, user]
  );

  const removeScenario = useCallback(
    async (scenarioId: string) => {
      if (user) {
        await deleteEvaluationScenario(scenarioId);
      }
      setEvaluationScenarios((prev) => prev.filter((s) => s.id !== scenarioId));
      await logAudit(
        'Deleted Evaluation Scenario',
        'evaluationScenario',
        scenarioId,
        'Removed scenario from Evaluation Lab.'
      );
    },
    [logAudit, user]
  );

  const addEvaluationRun = useCallback(
    async (run: EvaluationRun) => {
      if (user) {
        await recordEvaluationRun(run);
      }
      setEvaluationRuns((prev) => [run, ...prev]);
      await logAudit(
        'Executed Evaluation Run',
        'evaluationRun',
        run.id,
        `Scenario "${run.scenarioTitle}" scored ${run.overallScore}/100 (status: ${run.status}, guardrails: ${run.guardrailPassed ? 'pass' : 'fail'}).`
      );
    },
    [logAudit, user]
  );

  const saveUserSettings = useCallback(
    async (
      updates: Pick<
        UserProfile,
        'displayName' | 'workspaceName' | 'compactDensity' | 'autoSummarize' | 'retentionDays'
      >
    ) => {
      if (user) {
        await updateUserProfileSettings(user.uid, updates);
      }
      setProfile((prev) =>
        prev
          ? { ...prev, ...updates, updatedAt: new Date().toISOString() }
          : null
      );
      await logAudit(
        'Updated Workspace Settings',
        'userProfile',
        user?.uid || LOCAL_UID,
        `Workspace "${updates.workspaceName}", retention ${updates.retentionDays} days.`
      );
    },
    [logAudit, user]
  );

  const loadStarterDataset = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      if (user) {
        const seeded = await seedStarterWorkspaceData(
          user.uid,
          user.email || 'operator@mymark.local'
        );
        setConversations((prev) => [...seeded.conversations, ...prev]);
        setEvaluationScenarios(seeded.scenarios);
        const freshLogs = await fetchAuditLogs(user.uid);
        setAuditLogs(freshLogs);
      } else {
        const sample = createSampleDemoConversations(LOCAL_UID);
        setConversations((prev) => [...sample.conversations, ...prev]);
        setMessagesByConversation((prev) => ({
          ...prev,
          ...sample.messagesByConversation,
        }));
        await logAudit(
          'Loaded Starter Demo Dataset',
          'workspace',
          LOCAL_UID,
          'Loaded 3 simulated personal-loan conversations into local session preview.'
        );
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load starter dataset.');
    } finally {
      setLoadingData(false);
    }
  }, [logAudit, user]);

  return (
    <WorkspaceContext.Provider
      value={{
        authReady,
        user,
        profile,
        persistenceMode,
        enteredSessionPreview,
        loadingData,
        dataError,
        health,
        firestoreState,
        agentConfig,
        conversations,
        messagesByConversation,
        evaluationScenarios,
        evaluationRuns,
        auditLogs,
        signIn,
        signOut,
        enterLocalPreview,
        refreshHealth,
        refreshWorkspace,
        clearError: () => setDataError(null),
        persistAgentConfig,
        createConversation,
        updateConversation,
        removeConversation,
        loadMessages,
        addMessage,
        upsertScenario,
        removeScenario,
        addEvaluationRun,
        saveUserSettings,
        logAudit,
        loadStarterDataset,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
