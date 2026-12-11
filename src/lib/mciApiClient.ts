import {
  AccountContact,
  AccountHealthSnapshot,
  AccountRecord,
  CommitmentRecord,
  CommitmentStatus,
  IndustryName,
  InteractionAnalysis,
  InteractionChannel,
  InteractionRecord,
  IssueRecord,
  IssueSeverity,
  IssueWorkflowStatus,
  MciWorkspacePayload,
  OrganizationConfig,
  RelationshipStatus,
  UrgencyLevel,
} from '../types/mci';

async function mciRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/mci${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const mciApi = {
  bootstrap(): Promise<MciWorkspacePayload> {
    return mciRequest<MciWorkspacePayload>('/bootstrap');
  },

  resetDemo(): Promise<MciWorkspacePayload> {
    return mciRequest<MciWorkspacePayload>('/reset', { method: 'POST' });
  },

  search(q: string): Promise<{
    query: string;
    results: {
      accounts: AccountRecord[];
      contacts: AccountContact[];
      interactions: InteractionRecord[];
      issues: IssueRecord[];
      commitments: CommitmentRecord[];
    };
  }> {
    return mciRequest(`/search?q=${encodeURIComponent(q)}`);
  },

  createAccount(payload: {
    name: string;
    industry: IndustryName;
    segment: string;
    ownerId: string;
    relationshipStatus: RelationshipStatus;
    region: string;
    summary: string;
    primaryContact?: { name: string; title: string; email: string; phone?: string };
  }): Promise<{ account: AccountRecord; contact?: AccountContact; workspace: MciWorkspacePayload }> {
    return mciRequest('/accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAccount(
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
  ): Promise<{ account: AccountRecord; workspace: MciWorkspacePayload }> {
    return mciRequest(`/accounts/${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  analyzeInteraction(payload: {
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
  }): Promise<{ interaction: InteractionRecord; workspace: MciWorkspacePayload }> {
    return mciRequest('/interactions/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateInteractionAnalysis(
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
  ): Promise<{ interaction: InteractionRecord; workspace: MciWorkspacePayload }> {
    return mciRequest(`/interactions/${encodeURIComponent(interactionId)}/analysis`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  approveInteractionActions(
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
  ): Promise<{
    interaction: InteractionRecord;
    createdIssues: IssueRecord[];
    createdCommitments: CommitmentRecord[];
    updatedHealth: AccountHealthSnapshot;
    workspace: MciWorkspacePayload;
  }> {
    return mciRequest(`/interactions/${encodeURIComponent(interactionId)}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createIssue(payload: {
    accountId: string;
    title: string;
    description: string;
    category: string;
    priority: UrgencyLevel;
    severity: IssueSeverity;
    ownerId?: string;
    targetResolutionDate: string;
    linkedInteractionIds?: string[];
  }): Promise<{ issue: IssueRecord; workspace: MciWorkspacePayload }> {
    return mciRequest('/issues', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateIssue(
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
  ): Promise<{ issue: IssueRecord; workspace: MciWorkspacePayload }> {
    return mciRequest(`/issues/${encodeURIComponent(issueId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  createCommitment(payload: {
    accountId: string;
    sourceInteractionId?: string;
    description: string;
    ownerName: string;
    ownerParty: 'Internal Team' | 'Customer';
    dueDate: string;
    priority: UrgencyLevel;
    evidence?: string;
  }): Promise<{ commitment: CommitmentRecord; workspace: MciWorkspacePayload }> {
    return mciRequest('/commitments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateCommitment(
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
  ): Promise<{ commitment: CommitmentRecord; workspace: MciWorkspacePayload }> {
    return mciRequest(`/commitments/${encodeURIComponent(commitmentId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  updateConfig(
    patch: Partial<OrganizationConfig>
  ): Promise<{ config: OrganizationConfig; workspace: MciWorkspacePayload }> {
    return mciRequest('/config', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },
};
