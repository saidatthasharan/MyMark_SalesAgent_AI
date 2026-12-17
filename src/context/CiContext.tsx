import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth as firebaseAuth, googleProvider } from '../lib/firebase';
import {
  ActionHandoffCategory,
  CiRole,
  CiWorkspaceSnapshot,
  IndustryPresetId,
  InteractionChannel,
  InteractionSourceType,
  PolicyApprovalStatus,
  SentimentLabel,
  SupportedCiLanguage,
  TenantConfig,
  UrgencyLevel,
} from '../types/ci';
import {
  analyseInteractionById,
  CiApiError,
  CiAuthHeadersConfig,
  createPolicyDocument,
  decideProposedAction,
  executeCiBenchmark,
  fetchCiWorkspace,
  ingestCompletedInteraction,
  resetCiWorkspace,
  runMultiIndustryDemoScenario,
  runTeluguSupportDemoScenario,
  runShowcasePack,
  setPolicyApprovalStatus,
  submitEvalHumanReview,
  updateCiTenantConfig,
  updateInteractionReviewStatus,
} from '../lib/ciApiClient';
import {
  BusinessConversationStatus,
  getLanguageDisplayName,
  getPriorityMeta,
  getRuleStatusMeta,
} from '../lib/businessLabels';

export type CiModuleKey =
  | 'overview'
  | 'inbox'
  | 'intelligence'
  | 'actions'
  | 'pulse'
  | 'policies'
  | 'integrations'
  | 'evaluation'
  | 'settings';

export type MultiIndustryScenario =
  | 'enterprise_saas'
  | 'healthcare'
  | 'logistics'
  | 'ambiguous_category';

export interface InboxPresetFilter {
  status?: BusinessConversationStatus | 'all';
  sentiment?: SentimentLabel | 'all';
  priority?: UrgencyLevel | 'all';
  search?: string;
}

export type ActionsPresetFilter = 'all' | 'pending_approval' | ActionHandoffCategory;

interface CiContextValue {
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  sandboxPreviewActive: boolean;
  activeRole: CiRole;
  activeTenantId: string;
  activeModule: CiModuleKey;
  selectedInteractionId: string | null;
  inboxPresetFilter: InboxPresetFilter | null;
  actionsPresetFilter: ActionsPresetFilter | null;
  workspace: CiWorkspaceSnapshot | null;
  loading: boolean;
  busyAction: string | null;
  error: string | null;
  notice: string | null;
  setActiveModule: (module: CiModuleKey) => void;
  setSelectedInteractionId: (id: string | null) => void;
  openConversation: (interactionId: string) => void;
  navigateToInbox: (filter?: InboxPresetFilter) => void;
  navigateToActions: (filter?: ActionsPresetFilter) => void;
  clearInboxPresetFilter: () => void;
  clearActionsPresetFilter: () => void;
  setActiveRole: (role: CiRole) => void;
  setActiveTenantId: (tenantId: string) => void;
  signInWithGoogle: () => Promise<void>;
  enterSandboxPreview: () => void;
  signOut: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  loadMultiIndustryDemo: (scenario: MultiIndustryScenario) => Promise<void>;
  loadTeluguDemoScenario: () => Promise<void>;
  loadShowcasePack: () => Promise<void>;
  ingestInteraction: (payload: {
    externalInteractionId: string;
    sourceProvider: string;
    sourceType?: InteractionSourceType;
    channel?: InteractionChannel;
    businessDomain?: string;
    claimedName?: string;
    customerId?: string;
    accountId?: string;
    applicationId?: string;
    orderId?: string;
    rawTranscript: string;
    autoAnalyse?: boolean;
  }) => Promise<void>;
  analyseInteraction: (interactionId: string) => Promise<void>;
  updateReviewStatus: (
    interactionId: string,
    reviewStatus: 'pending_review' | 'reviewed' | 'escalated'
  ) => Promise<void>;
  decideAction: (actionId: string, decision: 'approve' | 'reject', reason?: string) => Promise<void>;
  addPolicy: (payload: {
    docId: string;
    title: string;
    category: string;
    department: string;
    industryTag?: string;
    version?: string;
    precedenceLevel?: string;
    approvalStatus?: PolicyApprovalStatus;
    clauseHeading?: string;
    clauseBody: string;
    slaHours?: number;
  }) => Promise<void>;
  updatePolicyStatus: (docId: string, status: PolicyApprovalStatus) => Promise<void>;
  updateTenantConfig: (patch: {
    organizationName?: string;
    industryPresetId?: IndustryPresetId;
    industryDomain?: string;
    reportingLanguage?: SupportedCiLanguage;
    minCohortSize?: number;
    retentionDays?: number;
    terminology?: TenantConfig['terminology'];
    workflowSettings?: TenantConfig['workflowSettings'];
  }) => Promise<void>;
  runEvalBenchmark: (benchmarkId: string) => Promise<void>;
  recordHumanEvalReview: (
    runId: string,
    status: 'human_verified' | 'human_rejected',
    notes?: string
  ) => Promise<void>;
  resetWorkspace: () => Promise<void>;
  clearMessages: () => void;
}

const CiContext = createContext<CiContextValue | null>(null);

const SCENARIO_LABELS: Record<MultiIndustryScenario, string> = {
  enterprise_saas: 'Enterprise SaaS',
  healthcare: 'Healthcare',
  logistics: 'Logistics',
  ambiguous_category: 'General Review',
};

export function CiProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sandboxPreviewActive, setSandboxPreviewActive] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('mymark-ci-sandbox-preview') === 'true';
    } catch {
      return false;
    }
  });
  const [activeRole, setActiveRole] = useState<CiRole>('tenant_admin');
  const [activeTenantId, setActiveTenantId] = useState<string>('tenant_mymark_sandbox');
  const [activeModule, setActiveModule] = useState<CiModuleKey>('overview');
  const [selectedInteractionId, setSelectedInteractionId] = useState<string | null>(null);
  const [inboxPresetFilter, setInboxPresetFilter] = useState<InboxPresetFilter | null>(null);
  const [actionsPresetFilter, setActionsPresetFilter] = useState<ActionsPresetFilter | null>(null);
  const [workspace, setWorkspace] = useState<CiWorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refreshInFlightRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('mymark-ci-sandbox-preview', sandboxPreviewActive ? 'true' : 'false');
      }
    } catch {
      // Browser storage may be unavailable; preview remains usable for this session.
    }
  }, [sandboxPreviewActive]);

  useEffect(() => {
    const unsub = onAuthStateChanged(firebaseAuth, (user) => {
      setFirebaseUser(user);
      if (user) setSandboxPreviewActive(false);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const getAuthConfig = useCallback(async (): Promise<CiAuthHeadersConfig | null> => {
    if (firebaseUser) {
      const idToken = await firebaseUser.getIdToken();
      return { idToken, role: activeRole, tenantId: activeTenantId };
    }
    if (sandboxPreviewActive) {
      return { sandboxPreview: true, role: activeRole, tenantId: activeTenantId };
    }
    return null;
  }, [firebaseUser, sandboxPreviewActive, activeRole, activeTenantId]);

  const refreshWorkspace = useCallback(async () => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const promise = (async () => {
      const authCfg = await getAuthConfig();
      if (!authCfg) {
        setWorkspace(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const snap = await fetchCiWorkspace(authCfg);
        setWorkspace(snap);
        if (snap.interactions.length > 0) {
          setSelectedInteractionId((prev) =>
            prev && snap.interactions.some((i) => i.interactionId === prev)
              ? prev
              : snap.interactions[0].interactionId
          );
        } else {
          setSelectedInteractionId(null);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load workspace data right now. Please try refreshing.'
        );
      } finally {
        setLoading(false);
      }
    })();

    refreshInFlightRef.current = promise;
    try {
      await promise;
    } finally {
      if (refreshInFlightRef.current === promise) {
        refreshInFlightRef.current = null;
      }
    }
  }, [getAuthConfig]);

  useEffect(() => {
    if (authReady && (firebaseUser || sandboxPreviewActive)) {
      void refreshWorkspace();
    }
  }, [authReady, firebaseUser, sandboxPreviewActive, activeRole, activeTenantId, refreshWorkspace]);

  const openConversation = useCallback((interactionId: string) => {
    setSelectedInteractionId(interactionId);
    setActiveModule('intelligence');
  }, []);

  const navigateToInbox = useCallback((filter?: InboxPresetFilter) => {
    setInboxPresetFilter(filter ?? null);
    setActiveModule('inbox');
  }, []);

  const navigateToActions = useCallback((filter?: ActionsPresetFilter) => {
    setActionsPresetFilter(filter ?? null);
    setActiveModule('actions');
  }, []);

  const clearInboxPresetFilter = useCallback(() => setInboxPresetFilter(null), []);
  const clearActionsPresetFilter = useCallback(() => setActionsPresetFilter(null), []);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    try {
      await signInWithPopup(firebaseAuth, googleProvider);
      setSandboxPreviewActive(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not complete. You can also explore using Sandbox Preview.'
      );
    }
  }, []);

  const enterSandboxPreview = useCallback(() => {
    setError(null);
    setSandboxPreviewActive(true);
  }, []);

  const signOut = useCallback(async () => {
    setSandboxPreviewActive(false);
    setWorkspace(null);
    setSelectedInteractionId(null);
    setInboxPresetFilter(null);
    setActionsPresetFilter(null);
    if (firebaseUser) {
      await firebaseSignOut(firebaseAuth);
    }
  }, [firebaseUser]);

  const runBusy = useCallback(
    async <T,>(label: string, fn: (authCfg: CiAuthHeadersConfig) => Promise<T>): Promise<T | null> => {
      const authCfg = await getAuthConfig();
      if (!authCfg) return null;
      setBusyAction(label);
      setError(null);
      setNotice(null);
      try {
        return await fn(authCfg);
      } catch (err) {
        if (err instanceof CiApiError) {
          setError(err.message);
        } else {
          setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
        }
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [getAuthConfig]
  );

  const loadMultiIndustryDemo = useCallback(
    async (scenario: MultiIndustryScenario) => {
      const res = await runBusy(`demo_${scenario}`, (authCfg) =>
        runMultiIndustryDemoScenario(authCfg, scenario)
      );
      if (res) {
        await refreshWorkspace();
        setSelectedInteractionId(res.interaction.interactionId);
        setActiveModule('intelligence');
        const priority = getPriorityMeta(res.analysis.urgency).label;
        setNotice(
          `Sample ${SCENARIO_LABELS[scenario]} conversation analysed (${res.interaction.externalInteractionId}) — suggested for ${res.analysis.routingDecision.departmentName} (${priority} priority).`
        );
      }
    },
    [runBusy, refreshWorkspace]
  );

  const loadTeluguDemoScenario = useCallback(async () => {
    const res = await runBusy('demo_te', (authCfg) => runTeluguSupportDemoScenario(authCfg));
    if (res) {
      await refreshWorkspace();
      setSelectedInteractionId(res.interaction.interactionId);
      setActiveModule('intelligence');
      setNotice(
        `Multilingual sample conversation analysed (${res.interaction.externalInteractionId}) — suggested for ${res.analysis.routingDecision.departmentName}.`
      );
    }
  }, [runBusy, refreshWorkspace]);

  const loadShowcasePack = useCallback(async () => {
    const res = await runBusy('demo_showcase_pack', (authCfg) => runShowcasePack(authCfg));
    if (res && res.results.length > 0) {
      await refreshWorkspace();
      setSelectedInteractionId(res.results[0].interaction.interactionId);
      setActiveModule('overview');
      setNotice(`Loaded and analysed ${res.count} customer operations conversations. Open Inbox to review the cases and Insights to explore findings.`);
    }
  }, [runBusy, refreshWorkspace]);

  const ingestInteraction = useCallback(
    async (payload: {
      externalInteractionId: string;
      sourceProvider: string;
      sourceType?: InteractionSourceType;
      channel?: InteractionChannel;
      businessDomain?: string;
      claimedName?: string;
      customerId?: string;
      accountId?: string;
      applicationId?: string;
      orderId?: string;
      rawTranscript: string;
      autoAnalyse?: boolean;
    }) => {
      const res = await runBusy('ingest', (authCfg) =>
        ingestCompletedInteraction(authCfg, {
          externalInteractionId: payload.externalInteractionId,
          sourceProvider: payload.sourceProvider,
          sourceType: payload.sourceType,
          channel: payload.channel,
          businessDomain: payload.businessDomain,
          identityClaims: {
            claimedName: payload.claimedName || undefined,
            customerId: payload.customerId || undefined,
            accountId: payload.accountId || undefined,
            applicationId: payload.applicationId || undefined,
            orderId: payload.orderId || undefined,
          },
          rawTranscript: payload.rawTranscript,
          autoAnalyse: payload.autoAnalyse ?? true,
        })
      );
      if (res) {
        await refreshWorkspace();
        setSelectedInteractionId(res.interaction.interactionId);
        setActiveModule(res.analysis ? 'intelligence' : 'inbox');
        setNotice(
          res.duplicate
            ? `This conversation (${res.interaction.externalInteractionId}) was already recorded — duplicate entry skipped safely.`
            : res.analysis
              ? `Conversation ${res.interaction.externalInteractionId} added and analysed (${res.interaction.totalPiiRedactions} sensitive detail${res.interaction.totalPiiRedactions === 1 ? '' : 's'} masked).`
              : `Conversation ${res.interaction.externalInteractionId} added and ready for analysis.`
        );
      }
    },
    [runBusy, refreshWorkspace]
  );

  const analyseInteraction = useCallback(
    async (interactionId: string) => {
      const res = await runBusy(`analyse_${interactionId}`, (authCfg) =>
        analyseInteractionById(authCfg, interactionId)
      );
      if (res) {
        await refreshWorkspace();
        setSelectedInteractionId(interactionId);
        setActiveModule('intelligence');
        setNotice(
          `Conversation analysed — recommended team: ${res.analysis.routingDecision.departmentName}.`
        );
      }
    },
    [runBusy, refreshWorkspace]
  );

  const updateReviewStatus = useCallback(
    async (interactionId: string, reviewStatus: 'pending_review' | 'reviewed' | 'escalated') => {
      const res = await runBusy(`review_${interactionId}`, (authCfg) =>
        updateInteractionReviewStatus(authCfg, interactionId, reviewStatus)
      );
      if (res) {
        await refreshWorkspace();
        const label =
          reviewStatus === 'reviewed'
            ? 'Completed'
            : reviewStatus === 'escalated'
              ? 'Escalated for review'
              : 'Waiting for review';
        setNotice(`Conversation status updated to "${label}".`);
      }
    },
    [runBusy, refreshWorkspace]
  );

  const decideAction = useCallback(
    async (actionId: string, decision: 'approve' | 'reject', reason?: string) => {
      const res = await runBusy(`action_${actionId}`, (authCfg) =>
        decideProposedAction(authCfg, actionId, decision, reason)
      );
      await refreshWorkspace();
      if (res) {
        setNotice(res.message);
      }
    },
    [runBusy, refreshWorkspace]
  );

  const addPolicy = useCallback(
    async (payload: {
      docId: string;
      title: string;
      category: string;
      department: string;
      industryTag?: string;
      version?: string;
      precedenceLevel?: string;
      approvalStatus?: PolicyApprovalStatus;
      clauseHeading?: string;
      clauseBody: string;
      slaHours?: number;
    }) => {
      const res = await runBusy('add_policy', (authCfg) => createPolicyDocument(authCfg, payload));
      if (res) {
        await refreshWorkspace();
        const statusLabel = getRuleStatusMeta(res.policy.approvalStatus).label;
        setNotice(`Business rule "${res.policy.title}" saved as ${statusLabel}.`);
      }
    },
    [runBusy, refreshWorkspace]
  );

  const updatePolicyStatus = useCallback(
    async (docId: string, status: PolicyApprovalStatus) => {
      const res = await runBusy(`pol_${docId}`, (authCfg) =>
        setPolicyApprovalStatus(authCfg, docId, status)
      );
      if (res) {
        await refreshWorkspace();
        const statusLabel = getRuleStatusMeta(status).label;
        setNotice(`Business rule updated to ${statusLabel}.`);
      }
    },
    [runBusy, refreshWorkspace]
  );

  const updateTenantConfig = useCallback(
    async (patch: {
      organizationName?: string;
      industryPresetId?: IndustryPresetId;
      industryDomain?: string;
      reportingLanguage?: SupportedCiLanguage;
      minCohortSize?: number;
      retentionDays?: number;
      terminology?: TenantConfig['terminology'];
      workflowSettings?: TenantConfig['workflowSettings'];
    }) => {
      const res = await runBusy('tenant_cfg', (authCfg) => updateCiTenantConfig(authCfg, patch));
      if (res) {
        await refreshWorkspace();
        setNotice(
          `Organisation settings saved (${res.tenantConfig.industryDomain} · Summaries in ${getLanguageDisplayName(res.tenantConfig.reportingLanguage)}).`
        );
      }
    },
    [runBusy, refreshWorkspace]
  );

  const runEvalBenchmark = useCallback(
    async (benchmarkId: string) => {
      const res = await runBusy(`eval_${benchmarkId}`, (authCfg) =>
        executeCiBenchmark(authCfg, benchmarkId)
      );
      if (res) {
        await refreshWorkspace();
        setNotice(
          `Quality check "${res.run.benchmarkTitle}" finished with ${res.run.overallScore}% accuracy — awaiting human sign-off.`
        );
      }
    },
    [runBusy, refreshWorkspace]
  );

  const recordHumanEvalReview = useCallback(
    async (runId: string, status: 'human_verified' | 'human_rejected', notes?: string) => {
      const res = await runBusy(`eval_hr_${runId}`, (authCfg) =>
        submitEvalHumanReview(authCfg, runId, status, notes)
      );
      if (res) {
        await refreshWorkspace();
        setNotice(
          status === 'human_verified'
            ? 'Quality check verified by team reviewer.'
            : 'Quality check flagged for follow-up.'
        );
      }
    },
    [runBusy, refreshWorkspace]
  );

  const resetWorkspace = useCallback(async () => {
    const res = await runBusy('reset', (authCfg) => resetCiWorkspace(authCfg));
    if (res) {
      setWorkspace(res);
      setSelectedInteractionId(null);
      setInboxPresetFilter(null);
      setActionsPresetFilter(null);
      setNotice('Sandbox workspace cleared and restored to defaults.');
    }
  }, [runBusy]);

  const clearMessages = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  const value = useMemo<CiContextValue>(
    () => ({
      firebaseUser,
      authReady,
      sandboxPreviewActive,
      activeRole,
      activeTenantId,
      activeModule,
      selectedInteractionId,
      inboxPresetFilter,
      actionsPresetFilter,
      workspace,
      loading,
      busyAction,
      error,
      notice,
      setActiveModule,
      setSelectedInteractionId,
      openConversation,
      navigateToInbox,
      navigateToActions,
      clearInboxPresetFilter,
      clearActionsPresetFilter,
      setActiveRole,
      setActiveTenantId,
      signInWithGoogle,
      enterSandboxPreview,
      signOut,
      refreshWorkspace,
      loadMultiIndustryDemo,
      loadTeluguDemoScenario,
      loadShowcasePack,
      ingestInteraction,
      analyseInteraction,
      updateReviewStatus,
      decideAction,
      addPolicy,
      updatePolicyStatus,
      updateTenantConfig,
      runEvalBenchmark,
      recordHumanEvalReview,
      resetWorkspace,
      clearMessages,
    }),
    [
      firebaseUser,
      authReady,
      sandboxPreviewActive,
      activeRole,
      activeTenantId,
      activeModule,
      selectedInteractionId,
      inboxPresetFilter,
      actionsPresetFilter,
      workspace,
      loading,
      busyAction,
      error,
      notice,
      openConversation,
      navigateToInbox,
      navigateToActions,
      clearInboxPresetFilter,
      clearActionsPresetFilter,
      signInWithGoogle,
      enterSandboxPreview,
      signOut,
      refreshWorkspace,
      loadMultiIndustryDemo,
      loadTeluguDemoScenario,
      loadShowcasePack,
      ingestInteraction,
      analyseInteraction,
      updateReviewStatus,
      decideAction,
      addPolicy,
      updatePolicyStatus,
      updateTenantConfig,
      runEvalBenchmark,
      recordHumanEvalReview,
      resetWorkspace,
      clearMessages,
    ]
  );

  return <CiContext.Provider value={value}>{children}</CiContext.Provider>;
}

export function useCi(): CiContextValue {
  const ctx = useContext(CiContext);
  if (!ctx) {
    throw new Error('useCi must be used inside CiProvider');
  }
  return ctx;
}
