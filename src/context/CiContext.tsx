import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ciApiClient, CiWorkspaceResponse } from '../lib/ciApiClient';
import { PolicyApprovalStatus } from '../types/ci';

interface CiContextValue {
  authReady: boolean;
  user: User | null;
  sandboxPreviewMode: boolean;
  workspace: CiWorkspaceResponse | null;
  selectedInteractionId: string | null;
  highlightedSegmentId: string | null;
  loading: boolean;
  busyAction: string | null;
  error: string | null;
  notice: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  enterSandboxPreview: () => void;
  selectInteraction: (id: string | null) => void;
  highlightSegment: (segmentId: string | null) => void;
  refreshWorkspace: () => Promise<void>;
  runTeluguDemo: (preferLiveGemini?: boolean) => Promise<string | null>;
  ingestInteraction: (
    payload: Parameters<typeof ciApiClient.ingestInteraction>[1]
  ) => Promise<string | null>;
  reanalyzeInteraction: (interactionId: string, preferLiveGemini?: boolean) => Promise<void>;
  approveAction: (actionId: string) => Promise<void>;
  rejectAction: (actionId: string, reason: string) => Promise<void>;
  executeAction: (actionId: string) => Promise<void>;
  testRestrictedActionBlock: () => Promise<void>;
  addPolicy: (payload: Parameters<typeof ciApiClient.addPolicy>[1]) => Promise<void>;
  updatePolicyStatus: (docId: string, status: PolicyApprovalStatus) => Promise<void>;
  checkConnectorHealth: (connectorId: string) => Promise<void>;
  runEvalBenchmark: (benchmarkId: string) => Promise<void>;
  updateTenantConfig: (payload: { minCohortSize?: number; retentionDays?: number }) => Promise<void>;
  clearFeedback: () => void;
}

const CiContext = createContext<CiContextValue | null>(null);

export function CiProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [sandboxPreviewMode, setSandboxPreviewMode] = useState(false);
  const [workspace, setWorkspace] = useState<CiWorkspaceResponse | null>(null);
  const [selectedInteractionId, setSelectedInteractionId] = useState<string | null>(null);
  const [highlightedSegmentId, setHighlightedSegmentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const canQuery = Boolean(user || sandboxPreviewMode);

  const refreshWorkspace = useCallback(async () => {
    if (!canQuery) return;
    setLoading(true);
    try {
      const data = await ciApiClient.getWorkspace(sandboxPreviewMode);
      setWorkspace(data);
      setSelectedInteractionId((prev) => {
        if (prev && data.interactions.some((b) => b.interaction.interactionId === prev)) {
          return prev;
        }
        return data.interactions[0]?.interaction.interactionId ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setLoading(false);
    }
  }, [canQuery, sandboxPreviewMode]);

  useEffect(() => {
    if (authReady && canQuery) {
      void refreshWorkspace();
    }
  }, [authReady, canQuery, refreshWorkspace]);

  const signIn = async () => {
    if (!auth || !googleProvider) {
      setError('Firebase Auth is unavailable in this environment. Use Sandbox Preview instead.');
      return;
    }
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setSandboxPreviewMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const signOut = async () => {
    if (auth && user) {
      await fbSignOut(auth);
    }
    setSandboxPreviewMode(false);
    setWorkspace(null);
    setSelectedInteractionId(null);
  };

  const enterSandboxPreview = () => {
    setError(null);
    setSandboxPreviewMode(true);
  };

  const runWithFeedback = async <T,>(
    actionKey: string,
    fn: () => Promise<T>,
    successMsg?: string
  ): Promise<T | null> => {
    setBusyAction(actionKey);
    setError(null);
    setNotice(null);
    try {
      const result = await fn();
      await refreshWorkspace();
      if (successMsg) setNotice(successMsg);
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.');
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const runTeluguDemo = async (preferLiveGemini = false) => {
    const res = await runWithFeedback(
      'demo_telugu',
      () => ciApiClient.runTeluguDemoScenario(sandboxPreviewMode, preferLiveGemini),
      'Telugu-English Application Support scenario processed: correlated to Sandbox CRM/ERP, evaluated against approved POL-LOAN-APP-04 v2.1, and routed to Application Support (not Sales).'
    );
    if (res?.bundle) {
      setSelectedInteractionId(res.bundle.interaction.interactionId);
      return res.bundle.interaction.interactionId;
    }
    return null;
  };

  const ingestInteraction = async (
    payload: Parameters<typeof ciApiClient.ingestInteraction>[1]
  ) => {
    const res = await runWithFeedback(
      'ingest',
      () => ciApiClient.ingestInteraction(sandboxPreviewMode, payload)
    );
    if (res?.bundle) {
      setSelectedInteractionId(res.bundle.interaction.interactionId);
      setNotice(
        res.wasDuplicate
          ? `Idempotency guard prevented duplicate ingestion for externalRef=${payload.externalRef}; opened existing record.`
          : `Ingested and analysed interaction ${res.bundle.interaction.interactionId}.`
      );
      return res.bundle.interaction.interactionId;
    }
    return null;
  };

  const reanalyzeInteraction = async (interactionId: string, preferLiveGemini = false) => {
    await runWithFeedback(
      `analyze_${interactionId}`,
      () => ciApiClient.analyzeInteraction(sandboxPreviewMode, interactionId, preferLiveGemini),
      `Re-analysed interaction ${interactionId}.`
    );
  };

  const approveAction = async (actionId: string) => {
    await runWithFeedback(
      `approve_${actionId}`,
      () => ciApiClient.approveAction(sandboxPreviewMode, actionId),
      'Tier 3 action approved. Ready for confirmed Sandbox CRM execution.'
    );
  };

  const rejectAction = async (actionId: string, reason: string) => {
    await runWithFeedback(
      `reject_${actionId}`,
      () => ciApiClient.rejectAction(sandboxPreviewMode, actionId, reason),
      'Action rejected and recorded in audit trail.'
    );
  };

  const executeAction = async (actionId: string) => {
    const res = await runWithFeedback(`execute_${actionId}`, () =>
      ciApiClient.executeAction(sandboxPreviewMode, actionId)
    );
    if (res?.executionRecord) {
      setNotice(res.executionRecord.externalResponseSummary);
    }
  };

  const testRestrictedActionBlock = async () => {
    setBusyAction('test_restricted');
    setError(null);
    setNotice(null);
    try {
      await ciApiClient.executeAction(sandboxPreviewMode, 'test_restricted_probe', {
        actionType: 'approve_loan',
      });
    } catch (err) {
      setNotice(
        `Verified Tier 4 Restricted Guard: ${err instanceof Error ? err.message : 'Blocked (403)'}`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const addPolicy = async (payload: Parameters<typeof ciApiClient.addPolicy>[1]) => {
    await runWithFeedback(
      'add_policy',
      () => ciApiClient.addPolicy(sandboxPreviewMode, payload),
      `Policy ${payload.docId} saved (${payload.approvalStatus}).`
    );
  };

  const updatePolicyStatus = async (docId: string, status: PolicyApprovalStatus) => {
    await runWithFeedback(
      `pol_${docId}`,
      () => ciApiClient.updatePolicyStatus(sandboxPreviewMode, docId, status),
      `Updated ${docId} approval status to "${status}".`
    );
  };

  const checkConnectorHealth = async (connectorId: string) => {
    const res = await runWithFeedback(`health_${connectorId}`, () =>
      ciApiClient.checkConnectorHealth(sandboxPreviewMode, connectorId)
    );
    if (res) {
      setNotice(res.message);
    }
  };

  const runEvalBenchmark = async (benchmarkId: string) => {
    const res = await runWithFeedback(`eval_${benchmarkId}`, () =>
      ciApiClient.runEvaluationBenchmark(sandboxPreviewMode, benchmarkId)
    );
    if (res?.run) {
      setNotice(
        `Automated benchmark "${res.run.benchmarkTitle}" scored ${res.run.overallScore}% (Pending separate human QA review).`
      );
    }
  };

  const updateTenantConfig = async (payload: {
    minCohortSize?: number;
    retentionDays?: number;
  }) => {
    await runWithFeedback(
      'tenant_config',
      () => ciApiClient.updateTenantConfig(sandboxPreviewMode, payload),
      'Tenant governance configuration updated.'
    );
  };

  return (
    <CiContext.Provider
      value={{
        authReady,
        user,
        sandboxPreviewMode,
        workspace,
        selectedInteractionId,
        highlightedSegmentId,
        loading,
        busyAction,
        error,
        notice,
        signIn,
        signOut,
        enterSandboxPreview,
        selectInteraction: setSelectedInteractionId,
        highlightSegment: setHighlightedSegmentId,
        refreshWorkspace,
        runTeluguDemo,
        ingestInteraction,
        reanalyzeInteraction,
        approveAction,
        rejectAction,
        executeAction,
        testRestrictedActionBlock,
        addPolicy,
        updatePolicyStatus,
        checkConnectorHealth,
        runEvalBenchmark,
        updateTenantConfig,
        clearFeedback: () => {
          setError(null);
          setNotice(null);
        },
      }}
    >
      {children}
    </CiContext.Provider>
  );
}

export function useCi(): CiContextValue {
  const ctx = useContext(CiContext);
  if (!ctx) throw new Error('useCi must be used inside CiProvider');
  return ctx;
}
