import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  MciModuleId,
  MciWorkspacePayload,
  OrganizationConfig,
  IndustryName,
  InteractionChannel,
  RelationshipStatus,
  UrgencyLevel,
  IssueSeverity,
  IssueWorkflowStatus,
  CommitmentStatus,
  InteractionAnalysis,
} from '../types/mci';
import { mciApi } from '../lib/mciApiClient';

export interface ToastItem {
  id: string;
  tone: 'success' | 'info' | 'error';
  message: string;
}

interface MciContextValue {
  workspace: MciWorkspacePayload | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
  activeModule: MciModuleId;
  setActiveModule: (mod: MciModuleId) => void;
  selectedAccountId: string | null;
  setSelectedAccountId: (id: string | null) => void;
  selectedInteractionId: string | null;
  setSelectedInteractionId: (id: string | null) => void;
  selectedIssueId: string | null;
  setSelectedIssueId: (id: string | null) => void;
  analyzeModalAccountId: string | null;
  isAnalyzeModalOpen: boolean;
  openAnalyzeModal: (accountId?: string) => void;
  closeAnalyzeModal: () => void;
  toasts: ToastItem[];
  pushToast: (tone: ToastItem['tone'], message: string) => void;
  dismissToast: (id: string) => void;
  navigateToAccount: (accountId: string) => void;
  navigateToInteraction: (interactionId: string) => void;
  navigateToIssue: (issueId: string) => void;
  refreshWorkspace: () => Promise<void>;
  resetDemoWorkspace: () => Promise<void>;
  createAccount: (payload: {
    name: string;
    industry: IndustryName;
    segment: string;
    ownerId: string;
    relationshipStatus: RelationshipStatus;
    region: string;
    summary: string;
    primaryContact?: { name: string; title: string; email: string; phone?: string };
  }) => Promise<string | null>;
  updateAccount: (
    accountId: string,
    patch: Partial<{
      name: string;
      industry: IndustryName;
      segment: string;
      ownerId: string;
      relationshipStatus: RelationshipStatus;
      region: string;
      summary: string;
    }>
  ) => Promise<boolean>;
  analyzeInteraction: (payload: {
    accountId: string;
    title: string;
    channel: InteractionChannel;
    category: string;
    occurredAt?: string;
    participants?: string[];
    ownerId?: string;
    sourceFileName?: string;
    rawContent: string;
    forceFallback?: boolean;
  }) => Promise<string | null>;
  updateInteractionAnalysis: (
    interactionId: string,
    patch: Partial<
      Pick<
        InteractionAnalysis,
        | 'executiveSummary'
        | 'customerIntent'
        | 'overallSentiment'
        | 'sentimentScore'
        | 'urgency'
        | 'keyTopics'
        | 'unresolvedQuestions'
        | 'recommendedNextActions'
        | 'humanReviewed'
      >
    >
  ) => Promise<boolean>;
  approveInteractionActions: (
    interactionId: string,
    payload: {
      issuesToCreate: {
        proposalId?: string;
        title: string;
        description: string;
        category: string;
        priority: UrgencyLevel;
        severity: IssueSeverity;
        ownerId?: string;
        targetResolutionDate?: string;
      }[];
      commitmentsToCreate: {
        proposalId?: string;
        description: string;
        ownerName: string;
        ownerParty: 'Internal Team' | 'Customer';
        dueDate: string;
        priority: UrgencyLevel;
        evidence?: string;
      }[];
    }
  ) => Promise<{
    createdIssueCount: number;
    createdCommitmentCount: number;
    newHealthScore: number;
  } | null>;
  createIssue: (payload: {
    accountId: string;
    title: string;
    description: string;
    category: string;
    priority: UrgencyLevel;
    severity: IssueSeverity;
    ownerId?: string;
    targetResolutionDate: string;
    linkedInteractionIds?: string[];
  }) => Promise<string | null>;
  updateIssue: (
    issueId: string,
    patch: Partial<{
      title: string;
      description: string;
      category: string;
      priority: UrgencyLevel;
      severity: IssueSeverity;
      ownerId: string;
      targetResolutionDate: string;
      status: IssueWorkflowStatus;
      rootCause: string;
      resolutionNotes: string;
      timelineNote: string;
    }>
  ) => Promise<boolean>;
  createCommitment: (payload: {
    accountId: string;
    sourceInteractionId?: string;
    description: string;
    ownerName: string;
    ownerParty: 'Internal Team' | 'Customer';
    dueDate: string;
    priority: UrgencyLevel;
    evidence?: string;
  }) => Promise<string | null>;
  updateCommitment: (
    commitmentId: string,
    patch: Partial<{
      description: string;
      ownerName: string;
      ownerParty: 'Internal Team' | 'Customer';
      dueDate: string;
      priority: UrgencyLevel;
      status: CommitmentStatus;
      completionNotes: string;
    }>
  ) => Promise<boolean>;
  updateConfig: (patch: Partial<OrganizationConfig>) => Promise<boolean>;
}

const MciContext = createContext<MciContextValue | null>(null);

export function MciProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<MciWorkspacePayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<MciModuleId>('overview');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [selectedInteractionId, setSelectedInteractionId] = useState<string | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [isAnalyzeModalOpen, setIsAnalyzeModalOpen] = useState<boolean>(false);
  const [analyzeModalAccountId, setAnalyzeModalAccountId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((tone: ToastItem['tone'], message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshWorkspace = useCallback(async () => {
    try {
      setError(null);
      const data = await mciApi.bootstrap();
      setWorkspace(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  const openAnalyzeModal = useCallback((accountId?: string) => {
    setAnalyzeModalAccountId(accountId ?? null);
    setIsAnalyzeModalOpen(true);
  }, []);

  const closeAnalyzeModal = useCallback(() => {
    setIsAnalyzeModalOpen(false);
  }, []);

  const navigateToAccount = useCallback((accountId: string) => {
    setSelectedAccountId(accountId);
    setActiveModule('accounts');
  }, []);

  const navigateToInteraction = useCallback((interactionId: string) => {
    setSelectedInteractionId(interactionId);
    setActiveModule('interactions');
  }, []);

  const navigateToIssue = useCallback((issueId: string) => {
    setSelectedIssueId(issueId);
    setActiveModule('issues');
  }, []);

  const resetDemoWorkspace = useCallback(async () => {
    setBusy(true);
    try {
      const data = await mciApi.resetDemo();
      setWorkspace(data);
      setSelectedAccountId(null);
      setSelectedInteractionId(null);
      setSelectedIssueId(null);
      pushToast('info', 'Demo Workspace reset to initial multi-industry baseline.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to reset workspace.');
    } finally {
      setBusy(false);
    }
  }, [pushToast]);

  const createAccount: MciContextValue['createAccount'] = useCallback(
    async (payload) => {
      setBusy(true);
      try {
        const res = await mciApi.createAccount(payload);
        setWorkspace(res.workspace);
        pushToast('success', `Created account "${res.account.name}".`);
        return res.account.id;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to create account.');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  const updateAccount: MciContextValue['updateAccount'] = useCallback(
    async (accountId, patch) => {
      setBusy(true);
      try {
        const res = await mciApi.updateAccount(accountId, patch);
        setWorkspace(res.workspace);
        pushToast('success', `Updated account "${res.account.name}".`);
        return true;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to update account.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  const analyzeInteraction: MciContextValue['analyzeInteraction'] = useCallback(
    async (payload) => {
      setBusy(true);
      try {
        const res = await mciApi.analyzeInteraction(payload);
        setWorkspace(res.workspace);
        setSelectedInteractionId(res.interaction.id);
        setIsAnalyzeModalOpen(false);
        setActiveModule('interactions');
        const engineText =
          res.interaction.analysis.analysisEngine === 'gemini'
            ? `Gemini (${res.interaction.analysis.modelUsed})`
            : 'Rule-Based Fallback';
        pushToast('success', `Interaction analyzed via ${engineText}. Ready for human review.`);
        return res.interaction.id;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Interaction analysis failed.');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  const updateInteractionAnalysis: MciContextValue['updateInteractionAnalysis'] = useCallback(
    async (interactionId, patch) => {
      setBusy(true);
      try {
        const res = await mciApi.updateInteractionAnalysis(interactionId, patch);
        setWorkspace(res.workspace);
        pushToast('success', 'Interaction insights updated and saved.');
        return true;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to save edits.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  const approveInteractionActions: MciContextValue['approveInteractionActions'] = useCallback(
    async (interactionId, payload) => {
      setBusy(true);
      try {
        const res = await mciApi.approveInteractionActions(interactionId, payload);
        setWorkspace(res.workspace);
        pushToast(
          'success',
          `Approved ${res.createdIssues.length} issue(s) and ${res.createdCommitments.length} commitment(s). Account health recalculated to ${res.updatedHealth.overallScore}/100.`
        );
        return {
          createdIssueCount: res.createdIssues.length,
          createdCommitmentCount: res.createdCommitments.length,
          newHealthScore: res.updatedHealth.overallScore,
        };
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Action approval failed.');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  const createIssue: MciContextValue['createIssue'] = useCallback(
    async (payload) => {
      setBusy(true);
      try {
        const res = await mciApi.createIssue(payload);
        setWorkspace(res.workspace);
        pushToast('success', `Logged ${res.issue.id} and recalculated account health.`);
        return res.issue.id;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to create issue.');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  const updateIssue: MciContextValue['updateIssue'] = useCallback(
    async (issueId, patch) => {
      setBusy(true);
      try {
        const res = await mciApi.updateIssue(issueId, patch);
        setWorkspace(res.workspace);
        pushToast('success', `Updated ${res.issue.id} (${res.issue.status}) — account health refreshed.`);
        return true;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to update issue.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  const createCommitment: MciContextValue['createCommitment'] = useCallback(
    async (payload) => {
      setBusy(true);
      try {
        const res = await mciApi.createCommitment(payload);
        setWorkspace(res.workspace);
        pushToast('success', `Added commitment ${res.commitment.id}.`);
        return res.commitment.id;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to create commitment.');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  const updateCommitment: MciContextValue['updateCommitment'] = useCallback(
    async (commitmentId, patch) => {
      setBusy(true);
      try {
        const res = await mciApi.updateCommitment(commitmentId, patch);
        setWorkspace(res.workspace);
        pushToast('success', `Updated ${res.commitment.id} to ${res.commitment.status}.`);
        return true;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to update commitment.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  const updateConfig: MciContextValue['updateConfig'] = useCallback(
    async (patch) => {
      setBusy(true);
      try {
        const res = await mciApi.updateConfig(patch);
        setWorkspace(res.workspace);
        pushToast('success', 'Organization configuration saved and all account health scores recalculated.');
        return true;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Unable to save configuration.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [pushToast]
  );

  return (
    <MciContext.Provider
      value={{
        workspace,
        loading,
        busy,
        error,
        activeModule,
        setActiveModule,
        selectedAccountId,
        setSelectedAccountId,
        selectedInteractionId,
        setSelectedInteractionId,
        selectedIssueId,
        setSelectedIssueId,
        analyzeModalAccountId,
        isAnalyzeModalOpen,
        openAnalyzeModal,
        closeAnalyzeModal,
        toasts,
        pushToast,
        dismissToast,
        navigateToAccount,
        navigateToInteraction,
        navigateToIssue,
        refreshWorkspace,
        resetDemoWorkspace,
        createAccount,
        updateAccount,
        analyzeInteraction,
        updateInteractionAnalysis,
        approveInteractionActions,
        createIssue,
        updateIssue,
        createCommitment,
        updateCommitment,
        updateConfig,
      }}
    >
      {children}
    </MciContext.Provider>
  );
}

export function useMci(): MciContextValue {
  const ctx = useContext(MciContext);
  if (!ctx) throw new Error('useMci must be used within MciProvider');
  return ctx;
}
