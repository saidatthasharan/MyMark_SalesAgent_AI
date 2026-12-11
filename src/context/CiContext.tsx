import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth as firebaseAuth, googleProvider } from '../lib/firebase';
import {
  CiRole,
  CiWorkspaceSnapshot,
  IndustryPresetId,
  InteractionChannel,
  InteractionSourceType,
  PolicyApprovalStatus,
  SupportedCiLanguage,
  TenantConfig,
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
  setPolicyApprovalStatus,
  submitEvalHumanReview,
  updateCiTenantConfig,
  updateInteractionReviewStatus,
} from '../lib/ciApiClient';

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

interface CiContextValue {
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  sandboxPreviewActive: boolean;
  activeRole: CiRole;
  activeTenantId: string;
  activeModule: CiModuleKey;
  selectedInteractionId: string | null;
  workspace: CiWorkspaceSnapshot | null;
  loading: boolean;
  busyAction: string | null;
  error: string | null;
  notice: string | null;
  setActiveModule: (module: CiModuleKey) => void;
  setSelectedInteractionId: (id: string | null) => void;
  setActiveRole: (role: CiRole) => void;
  setActiveTenantId: (tenantId: string) => void;
  signInWithGoogle: () => Promise<void>;
  enterSandboxPreview: () => void;
  signOut: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  loadMultiIndustryDemo: (scenario: MultiIndustryScenario) => Promise<void>;
  loadTeluguDemoScenario: () => Promise<void>;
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

export function CiProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sandboxPreviewActive, setSandboxPreviewActive] = useState(false);
  const [activeRole, setActiveRole] = useState<CiRole>('tenant_admin');
  const [activeTenantId, setActiveTenantId] = useState<string>('tenant_mymark_sandbox');
  const [activeModule, setActiveModule] = useState<CiModuleKey>('overview');
  const [selectedInteractionId, setSelectedInteractionId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<CiWorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(firebaseAuth, (user) => {
      setFirebaseUser(user);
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
      setError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setLoading(false);
    }
  }, [getAuthConfig]);

  useEffect(() => {
    if (authReady && (firebaseUser || sandboxPreviewActive)) {
      void refreshWorkspace();
    }
  }, [authReady, firebaseUser, sandboxPreviewActive, activeRole, activeTenantId, refreshWorkspace]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    try {
      await signInWithPopup(firebaseAuth, googleProvider);
      setSandboxPreviewActive(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not complete. You can also use Sandbox Preview.'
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
          setError(err instanceof Error ? err.message : 'Operation failed.');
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
        setNotice(
          `Ingested & analysed ${scenario.replace(/_/g, ' ')} interaction (${res.interaction.externalInteractionId}) — ${res.analysis.routingDecision.departmentName} (${res.analysis.urgency.toUpperCase()}).`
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
        `Financial-services QA fixture analysed (${res.interaction.externalInteractionId}): routed to ${res.analysis.routingDecision.departmentName}.`
      );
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
            ? `Idempotent deduplication blocked duplicate ingestion of ${res.interaction.externalInteractionId}.`
            : `Completed interaction ${res.interaction.externalInteractionId} ingested (${res.interaction.totalPiiRedactions} PII token(s) redacted).`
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
          `Analysis complete (${res.analysis.modelUsed}): routed to ${res.analysis.routingDecision.departmentName}.`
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
        setNotice(`Interaction review status updated to ${reviewStatus.replace(/_/g, ' ')}.`);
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
        setNotice(`Policy ${res.policy.docId} saved (${res.policy.approvalStatus}).`);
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
        setNotice(`Policy ${docId} updated to ${status}.`);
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
          `Organization configuration updated (${res.tenantConfig.industryDomain} · Reporting: ${res.tenantConfig.reportingLanguage.toUpperCase()}).`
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
          `Automated benchmark "${res.run.benchmarkTitle}" finished (${res.run.overallScore}% — Pending Human Review).`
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
        setNotice(`Human QA review recorded for ${runId}: ${status.replace(/_/g, ' ')}.`);
      }
    },
    [runBusy, refreshWorkspace]
  );

  const resetWorkspace = useCallback(async () => {
    const res = await runBusy('reset', (authCfg) => resetCiWorkspace(authCfg));
    if (res) {
      setWorkspace(res);
      setSelectedInteractionId(null);
      setNotice('Sandbox workspace reset.');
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
      workspace,
      loading,
      busyAction,
      error,
      notice,
      setActiveModule,
      setSelectedInteractionId,
      setActiveRole,
      setActiveTenantId,
      signInWithGoogle,
      enterSandboxPreview,
      signOut,
      refreshWorkspace,
      loadMultiIndustryDemo,
      loadTeluguDemoScenario,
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
      workspace,
      loading,
      busyAction,
      error,
      notice,
      signInWithGoogle,
      enterSandboxPreview,
      signOut,
      refreshWorkspace,
      loadMultiIndustryDemo,
      loadTeluguDemoScenario,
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
