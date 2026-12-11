import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  AccountContact,
  AccountHealthSnapshot,
  AccountRecord,
  AuditLogEntry,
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
  TeamUser,
  UrgencyLevel,
  WorkspaceNotification,
} from '../src/types/mci';
import { calculateAccountHealth } from './mciHealthEngine';
import { createDemoWorkspaceSeed, DEMO_ORG_ID } from './mciDemoSeed';
import { analyzeInteraction, isGeminiConfigured } from './mciAnalyzer';

type DemoWorkspaceSeed = ReturnType<typeof createDemoWorkspaceSeed>;

const PERSISTENCE_FILE = path.resolve(process.cwd(), '.mymark-mci-data.json');

export interface MciStoreOptions {
  persistToDisk?: boolean;
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

export class MciStore {
  private state: DemoWorkspaceSeed;
  private persistToDisk: boolean;

  constructor(options: MciStoreOptions = { persistToDisk: true }) {
    this.persistToDisk = options.persistToDisk ?? true;
    this.state = this.loadInitialState();
  }

  private loadInitialState(): DemoWorkspaceSeed {
    if (this.persistToDisk) {
      try {
        if (fs.existsSync(PERSISTENCE_FILE)) {
          const raw = fs.readFileSync(PERSISTENCE_FILE, 'utf8');
          const parsed = JSON.parse(raw) as DemoWorkspaceSeed;
          if (parsed && parsed.config && Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
            return parsed;
          }
        }
      } catch {
        // Fall back to clean Demo Workspace seed if persisted file is unreadable
      }
    }
    return createDemoWorkspaceSeed();
  }

  private save(): void {
    if (!this.persistToDisk) return;
    try {
      const tmp = `${PERSISTENCE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmp, PERSISTENCE_FILE);
    } catch {
      // Non-fatal in read-only test environments
    }
  }

  private getCurrentActor(): TeamUser {
    return this.state.users[0];
  }

  private appendAudit(
    action: string,
    entityType: AuditLogEntry['entityType'],
    entityId: string,
    summary: string,
    actor?: TeamUser
  ): void {
    const user = actor ?? this.getCurrentActor();
    this.state.auditLogs.unshift({
      id: makeId('aud'),
      organizationId: DEMO_ORG_ID,
      timestamp: new Date().toISOString(),
      actorName: user.name,
      actorRole: user.role,
      action,
      entityType,
      entityId,
      summary,
    });
    if (this.state.auditLogs.length > 250) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 250);
    }
  }

  private refreshOverdueCommitments(): void {
    const today = new Date().toISOString().slice(0, 10);
    for (const c of this.state.commitments) {
      if ((c.status === 'Open' || c.status === 'In Progress') && c.dueDate < today) {
        c.status = 'Overdue';
      }
    }
  }

  public computeAllHealth(): Record<string, AccountHealthSnapshot> {
    this.refreshOverdueCommitments();
    const map: Record<string, AccountHealthSnapshot> = {};
    for (const account of this.state.accounts) {
      const accInteractions = this.state.interactions.filter((i) => i.accountId === account.id);
      const accIssues = this.state.issues.filter((i) => i.accountId === account.id);
      const accCommitments = this.state.commitments.filter((c) => c.accountId === account.id);
      map[account.id] = calculateAccountHealth(
        account,
        accInteractions,
        accIssues,
        accCommitments,
        this.state.config
      );
    }
    return map;
  }

  private buildNotifications(
    healthByAccount: Record<string, AccountHealthSnapshot>
  ): WorkspaceNotification[] {
    const notifications: WorkspaceNotification[] = [];
    const cfg = this.state.config.notifications;

    if (cfg.criticalEscalations) {
      const escalatedIssues = this.state.issues.filter(
        (i) =>
          (i.status === 'Escalated' || i.severity === 'Critical') &&
          i.status !== 'Resolved' &&
          i.status !== 'Closed'
      );
      for (const iss of escalatedIssues.slice(0, 4)) {
        const acc = this.state.accounts.find((a) => a.id === iss.accountId);
        notifications.push({
          id: `notif_iss_${iss.id}`,
          severity: 'critical',
          title: `${iss.severity} ${this.state.config.terminology.issueSingular}: ${acc?.name ?? iss.accountId}`,
          detail: iss.title,
          module: 'issues',
          entityId: iss.id,
          timestamp: iss.updatedAt,
        });
      }
    }

    if (cfg.overdueCommitments) {
      const overdue = this.state.commitments.filter((c) => c.status === 'Overdue');
      for (const cmt of overdue.slice(0, 4)) {
        const acc = this.state.accounts.find((a) => a.id === cmt.accountId);
        notifications.push({
          id: `notif_cmt_${cmt.id}`,
          severity: 'warning',
          title: `Overdue ${this.state.config.terminology.commitmentSingular} — ${acc?.name ?? cmt.accountId}`,
          detail: `${cmt.description.slice(0, 110)} (due ${cmt.dueDate})`,
          module: 'commitments',
          entityId: cmt.id,
          timestamp: cmt.updatedAt,
        });
      }
    }

    if (cfg.healthScoreDropAlert) {
      for (const acc of this.state.accounts) {
        const h = healthByAccount[acc.id];
        if (h && h.category === 'At Risk') {
          notifications.push({
            id: `notif_hlth_${acc.id}`,
            severity: 'critical',
            title: `At-Risk ${this.state.config.terminology.accountSingular}: ${acc.name} (${h.overallScore}/100)`,
            detail: h.recommendedNextBestAction,
            module: 'health',
            entityId: acc.id,
            timestamp: h.calculatedAt,
          });
        }
      }
    }

    return notifications.slice(0, 12);
  }

  public getBootstrap(): MciWorkspacePayload {
    const healthByAccount = this.computeAllHealth();
    const notifications = this.buildNotifications(healthByAccount);
    return {
      workspaceLabel: 'Demo Workspace',
      geminiConfigured: isGeminiConfigured(),
      config: this.state.config,
      currentUser: this.getCurrentActor(),
      users: this.state.users,
      accounts: this.state.accounts,
      contacts: this.state.contacts,
      interactions: this.state.interactions,
      issues: this.state.issues,
      commitments: this.state.commitments,
      healthByAccount,
      auditLogs: this.state.auditLogs,
      notifications,
    };
  }

  public createAccount(input: {
    name: string;
    industry: IndustryName;
    segment: string;
    ownerId: string;
    relationshipStatus: RelationshipStatus;
    region: string;
    summary: string;
    primaryContact?: {
      name: string;
      title: string;
      email: string;
      phone?: string;
    };
  }): { account: AccountRecord; contact?: AccountContact } {
    const owner =
      this.state.users.find((u) => u.id === input.ownerId) ?? this.state.users[0];
    const now = new Date().toISOString();
    const account: AccountRecord = {
      id: makeId('acc'),
      organizationId: DEMO_ORG_ID,
      name: input.name.trim(),
      industry: input.industry,
      segment: input.segment.trim() || 'Enterprise',
      ownerId: owner.id,
      ownerName: owner.name,
      relationshipStatus: input.relationshipStatus,
      customerSince: now.slice(0, 10),
      region: input.region.trim() || 'North America',
      summary: input.summary.trim(),
      baselineHealthHistory: [
        { month: 'Jul', score: 78 },
        { month: 'Aug', score: 79 },
        { month: 'Sep', score: 80 },
      ],
      createdAt: now,
      updatedAt: now,
    };
    this.state.accounts.unshift(account);

    let contact: AccountContact | undefined;
    if (input.primaryContact && input.primaryContact.name.trim()) {
      contact = {
        id: makeId('cnt'),
        organizationId: DEMO_ORG_ID,
        accountId: account.id,
        name: input.primaryContact.name.trim(),
        title: input.primaryContact.title.trim() || 'Primary Contact',
        email: input.primaryContact.email.trim(),
        phone: (input.primaryContact.phone || '').trim(),
        influenceLevel: 'Executive Sponsor',
      };
      this.state.contacts.unshift(contact);
    }

    this.appendAudit(
      'ACCOUNT_CREATED',
      'Account',
      account.id,
      `Created ${this.state.config.terminology.accountSingular} "${account.name}" (${account.industry}, ${account.segment}).`
    );
    this.save();
    return { account, contact };
  }

  public updateAccount(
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
  ): AccountRecord | null {
    const account = this.state.accounts.find((a) => a.id === accountId);
    if (!account) return null;

    if (typeof patch.name === 'string' && patch.name.trim()) account.name = patch.name.trim();
    if (patch.industry) account.industry = patch.industry;
    if (typeof patch.segment === 'string' && patch.segment.trim()) account.segment = patch.segment.trim();
    if (patch.relationshipStatus) account.relationshipStatus = patch.relationshipStatus;
    if (typeof patch.region === 'string' && patch.region.trim()) account.region = patch.region.trim();
    if (typeof patch.summary === 'string') account.summary = patch.summary.trim();
    if (patch.ownerId) {
      const owner = this.state.users.find((u) => u.id === patch.ownerId);
      if (owner) {
        account.ownerId = owner.id;
        account.ownerName = owner.name;
      }
    }
    account.updatedAt = new Date().toISOString();

    this.appendAudit(
      'ACCOUNT_UPDATED',
      'Account',
      account.id,
      `Updated ${account.name} (${account.relationshipStatus}, owner ${account.ownerName}).`
    );
    this.save();
    return account;
  }

  public async ingestAndAnalyzeInteraction(input: {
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
  }): Promise<InteractionRecord | null> {
    const account = this.state.accounts.find((a) => a.id === input.accountId);
    if (!account) return null;

    const owner =
      this.state.users.find((u) => u.id === input.ownerId) ??
      this.state.users.find((u) => u.id === account.ownerId) ??
      this.state.users[0];

    const participants = (input.participants ?? [])
      .map((p) => p.trim())
      .filter(Boolean);
    if (participants.length === 0) {
      const accountContacts = this.state.contacts
        .filter((c) => c.accountId === account.id)
        .slice(0, 2)
        .map((c) => `${c.name} (${c.title})`);
      participants.push(...accountContacts, `${owner.name} (${owner.role})`);
    }

    const analysis = await analyzeInteraction({
      accountName: account.name,
      accountIndustry: account.industry,
      title: input.title.trim(),
      channel: input.channel,
      category: input.category,
      participants,
      ownerName: owner.name,
      rawContent: input.rawContent,
      config: this.state.config,
      forceFallback: input.forceFallback,
    });

    const now = new Date().toISOString();
    const record: InteractionRecord = {
      id: makeId('int'),
      organizationId: DEMO_ORG_ID,
      accountId: account.id,
      title: input.title.trim(),
      channel: input.channel,
      category: input.category.trim() || 'Executive Business Review',
      occurredAt: input.occurredAt || now,
      participants,
      ownerId: owner.id,
      ownerName: owner.name,
      sourceFileName: input.sourceFileName,
      rawContent: input.rawContent.trim(),
      analysis,
      createdAt: now,
      updatedAt: now,
    };

    this.state.interactions.unshift(record);
    this.appendAudit(
      'INTERACTION_ANALYZED',
      'Interaction',
      record.id,
      `Analyzed "${record.title}" for ${account.name} via ${analysis.analysisEngine === 'gemini' ? `Gemini (${analysis.modelUsed})` : 'Rule-Based Fallback'} — ${analysis.overallSentiment} (${analysis.sentimentScore}), ${analysis.proposedIssues.length} proposed issue(s), ${analysis.proposedCommitments.length} proposed commitment(s).`
    );
    this.save();
    return record;
  }

  public updateInteractionAnalysis(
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
  ): InteractionRecord | null {
    const interaction = this.state.interactions.find((i) => i.id === interactionId);
    if (!interaction) return null;

    if (typeof patch.executiveSummary === 'string') {
      interaction.analysis.executiveSummary = patch.executiveSummary.trim();
    }
    if (typeof patch.customerIntent === 'string') {
      interaction.analysis.customerIntent = patch.customerIntent.trim();
    }
    if (patch.overallSentiment) {
      interaction.analysis.overallSentiment = patch.overallSentiment;
    }
    if (typeof patch.sentimentScore === 'number' && Number.isFinite(patch.sentimentScore)) {
      interaction.analysis.sentimentScore = Math.max(-100, Math.min(100, Math.round(patch.sentimentScore)));
    }
    if (patch.urgency) {
      interaction.analysis.urgency = patch.urgency;
    }
    if (Array.isArray(patch.keyTopics)) {
      interaction.analysis.keyTopics = patch.keyTopics.map((t) => String(t).trim()).filter(Boolean);
    }
    if (Array.isArray(patch.unresolvedQuestions)) {
      interaction.analysis.unresolvedQuestions = patch.unresolvedQuestions
        .map((q) => String(q).trim())
        .filter(Boolean);
    }
    if (Array.isArray(patch.recommendedNextActions)) {
      interaction.analysis.recommendedNextActions = patch.recommendedNextActions
        .map((a) => String(a).trim())
        .filter(Boolean);
    }
    if (patch.humanReviewed === true) {
      interaction.analysis.humanReviewed = true;
      interaction.analysis.reviewedBy = this.getCurrentActor().name;
      interaction.analysis.reviewedAt = new Date().toISOString();
    }

    interaction.updatedAt = new Date().toISOString();
    this.appendAudit(
      'INTERACTION_EDITED',
      'Interaction',
      interaction.id,
      `Human review updated insights for "${interaction.title}".`
    );
    this.save();
    return interaction;
  }

  public approveInteractionActions(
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
  ): {
    interaction: InteractionRecord;
    createdIssues: IssueRecord[];
    createdCommitments: CommitmentRecord[];
    updatedHealth: AccountHealthSnapshot;
  } | null {
    const interaction = this.state.interactions.find((i) => i.id === interactionId);
    if (!interaction) return null;

    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const createdIssues: IssueRecord[] = [];
    const createdCommitments: CommitmentRecord[] = [];

    for (const item of payload.issuesToCreate) {
      const owner =
        this.state.users.find((u) => u.id === item.ownerId) ??
        this.state.users.find((u) => u.id === interaction.ownerId) ??
        this.state.users[0];

      const nextNum = 1001 + this.state.issues.length;
      const issueId = `ISS-${nextNum}`;
      const issue: IssueRecord = {
        id: issueId,
        organizationId: DEMO_ORG_ID,
        accountId: interaction.accountId,
        title: item.title.trim(),
        description: item.description.trim(),
        category: item.category.trim() || this.state.config.issueCategories[0] || 'Technical Integration',
        priority: item.priority,
        severity: item.severity,
        ownerId: owner.id,
        ownerName: owner.name,
        reportedDate: today,
        targetResolutionDate:
          item.targetResolutionDate ||
          new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        status: item.severity === 'Critical' ? 'Escalated' : 'New',
        rootCause: 'Approved from interaction intelligence review; technical triage assigned.',
        resolutionNotes: '',
        linkedInteractionIds: [interaction.id],
        timeline: [
          {
            id: makeId('tl'),
            timestamp: now,
            actor: this.getCurrentActor().name,
            note: `Approved and created from interaction "${interaction.title}".`,
            status: item.severity === 'Critical' ? 'Escalated' : 'New',
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      this.state.issues.unshift(issue);
      createdIssues.push(issue);

      if (item.proposalId) {
        const prop = interaction.analysis.proposedIssues.find(
          (p) => p.proposalId === item.proposalId
        );
        if (prop) prop.approvedIssueId = issue.id;
      }
    }

    for (const item of payload.commitmentsToCreate) {
      const nextNum = 2001 + this.state.commitments.length;
      const commitmentId = `CMT-${nextNum}`;
      const status: CommitmentStatus = item.dueDate < today ? 'Overdue' : 'Open';
      const commitment: CommitmentRecord = {
        id: commitmentId,
        organizationId: DEMO_ORG_ID,
        accountId: interaction.accountId,
        sourceInteractionId: interaction.id,
        description: item.description.trim(),
        ownerName: item.ownerName.trim() || interaction.ownerName,
        ownerParty: item.ownerParty,
        dueDate: item.dueDate,
        priority: item.priority,
        status,
        evidence: item.evidence?.trim() || `Approved from "${interaction.title}"`,
        completionNotes: '',
        createdAt: now,
        updatedAt: now,
      };
      this.state.commitments.unshift(commitment);
      createdCommitments.push(commitment);

      if (item.proposalId) {
        const prop = interaction.analysis.proposedCommitments.find(
          (p) => p.proposalId === item.proposalId
        );
        if (prop) prop.approvedCommitmentId = commitment.id;
      }
    }

    interaction.analysis.humanReviewed = true;
    interaction.analysis.reviewedBy = this.getCurrentActor().name;
    interaction.analysis.reviewedAt = now;
    interaction.updatedAt = now;

    const allHealth = this.computeAllHealth();
    const updatedHealth = allHealth[interaction.accountId];

    this.appendAudit(
      'AI_ACTIONS_APPROVED',
      'Interaction',
      interaction.id,
      `Approved ${createdIssues.length} issue(s) and ${createdCommitments.length} commitment(s) from "${interaction.title}". Recalculated account health: ${updatedHealth.overallScore}/100 (${updatedHealth.category}).`
    );
    this.save();

    return {
      interaction,
      createdIssues,
      createdCommitments,
      updatedHealth,
    };
  }

  public createIssue(input: {
    accountId: string;
    title: string;
    description: string;
    category: string;
    priority: UrgencyLevel;
    severity: IssueSeverity;
    ownerId?: string;
    targetResolutionDate: string;
    linkedInteractionIds?: string[];
  }): IssueRecord | null {
    const account = this.state.accounts.find((a) => a.id === input.accountId);
    if (!account) return null;
    const owner =
      this.state.users.find((u) => u.id === input.ownerId) ??
      this.state.users.find((u) => u.id === account.ownerId) ??
      this.state.users[0];

    const now = new Date().toISOString();
    const issue: IssueRecord = {
      id: `ISS-${1001 + this.state.issues.length}`,
      organizationId: DEMO_ORG_ID,
      accountId: account.id,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category.trim() || this.state.config.issueCategories[0] || 'Technical Integration',
      priority: input.priority,
      severity: input.severity,
      ownerId: owner.id,
      ownerName: owner.name,
      reportedDate: now.slice(0, 10),
      targetResolutionDate: input.targetResolutionDate,
      status: 'New',
      rootCause: 'Under investigation.',
      resolutionNotes: '',
      linkedInteractionIds: input.linkedInteractionIds ?? [],
      timeline: [
        {
          id: makeId('tl'),
          timestamp: now,
          actor: this.getCurrentActor().name,
          note: `Logged new ${this.state.config.terminology.issueSingular.toLowerCase()} for ${account.name}.`,
          status: 'New',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    this.state.issues.unshift(issue);
    this.appendAudit(
      'ISSUE_CREATED',
      'Issue',
      issue.id,
      `Created ${issue.id} (${issue.severity}) for ${account.name}: ${issue.title}.`
    );
    this.save();
    return issue;
  }

  public updateIssue(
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
  ): IssueRecord | null {
    const issue = this.state.issues.find((i) => i.id === issueId);
    if (!issue) return null;

    const prevStatus = issue.status;
    if (typeof patch.title === 'string' && patch.title.trim()) issue.title = patch.title.trim();
    if (typeof patch.description === 'string') issue.description = patch.description.trim();
    if (typeof patch.category === 'string' && patch.category.trim()) issue.category = patch.category.trim();
    if (patch.priority) issue.priority = patch.priority;
    if (patch.severity) issue.severity = patch.severity;
    if (typeof patch.targetResolutionDate === 'string' && patch.targetResolutionDate) {
      issue.targetResolutionDate = patch.targetResolutionDate;
    }
    if (patch.ownerId) {
      const owner = this.state.users.find((u) => u.id === patch.ownerId);
      if (owner) {
        issue.ownerId = owner.id;
        issue.ownerName = owner.name;
      }
    }
    if (typeof patch.rootCause === 'string') issue.rootCause = patch.rootCause.trim();
    if (typeof patch.resolutionNotes === 'string') issue.resolutionNotes = patch.resolutionNotes.trim();
    if (patch.status) issue.status = patch.status;

    const now = new Date().toISOString();
    issue.updatedAt = now;

    if (patch.status && patch.status !== prevStatus) {
      issue.timeline.push({
        id: makeId('tl'),
        timestamp: now,
        actor: this.getCurrentActor().name,
        note:
          patch.timelineNote?.trim() ||
          `Status transitioned from ${prevStatus} to ${patch.status}.`,
        status: patch.status,
      });
    } else if (patch.timelineNote?.trim()) {
      issue.timeline.push({
        id: makeId('tl'),
        timestamp: now,
        actor: this.getCurrentActor().name,
        note: patch.timelineNote.trim(),
      });
    }

    this.appendAudit(
      'ISSUE_UPDATED',
      'Issue',
      issue.id,
      `Updated ${issue.id} (${issue.status}, ${issue.severity}, owner ${issue.ownerName}).`
    );
    this.save();
    return issue;
  }

  public createCommitment(input: {
    accountId: string;
    sourceInteractionId?: string;
    description: string;
    ownerName: string;
    ownerParty: 'Internal Team' | 'Customer';
    dueDate: string;
    priority: UrgencyLevel;
    evidence?: string;
  }): CommitmentRecord | null {
    const account = this.state.accounts.find((a) => a.id === input.accountId);
    if (!account) return null;

    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const commitment: CommitmentRecord = {
      id: `CMT-${2001 + this.state.commitments.length}`,
      organizationId: DEMO_ORG_ID,
      accountId: account.id,
      sourceInteractionId: input.sourceInteractionId,
      description: input.description.trim(),
      ownerName: input.ownerName.trim() || account.ownerName,
      ownerParty: input.ownerParty,
      dueDate: input.dueDate,
      priority: input.priority,
      status: input.dueDate < today ? 'Overdue' : 'Open',
      evidence: input.evidence?.trim() || 'Recorded manually in Commitment Tracker.',
      completionNotes: '',
      createdAt: now,
      updatedAt: now,
    };
    this.state.commitments.unshift(commitment);
    this.appendAudit(
      'COMMITMENT_CREATED',
      'Commitment',
      commitment.id,
      `Logged ${commitment.id} for ${account.name} (due ${commitment.dueDate}, owner ${commitment.ownerName}).`
    );
    this.save();
    return commitment;
  }

  public updateCommitment(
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
  ): CommitmentRecord | null {
    const cmt = this.state.commitments.find((c) => c.id === commitmentId);
    if (!cmt) return null;

    if (typeof patch.description === 'string' && patch.description.trim()) {
      cmt.description = patch.description.trim();
    }
    if (typeof patch.ownerName === 'string' && patch.ownerName.trim()) {
      cmt.ownerName = patch.ownerName.trim();
    }
    if (patch.ownerParty) cmt.ownerParty = patch.ownerParty;
    if (typeof patch.dueDate === 'string' && patch.dueDate) cmt.dueDate = patch.dueDate;
    if (patch.priority) cmt.priority = patch.priority;
    if (patch.status) cmt.status = patch.status;
    if (typeof patch.completionNotes === 'string') {
      cmt.completionNotes = patch.completionNotes.trim();
    }
    cmt.updatedAt = new Date().toISOString();

    this.appendAudit(
      'COMMITMENT_UPDATED',
      'Commitment',
      cmt.id,
      `Updated ${cmt.id} to ${cmt.status} (due ${cmt.dueDate}).`
    );
    this.save();
    return cmt;
  }

  public updateConfig(patch: Partial<OrganizationConfig>): OrganizationConfig {
    const cfg = this.state.config;
    if (typeof patch.organizationName === 'string' && patch.organizationName.trim()) {
      cfg.organizationName = patch.organizationName.trim();
    }
    if (patch.primaryIndustry) cfg.primaryIndustry = patch.primaryIndustry;
    if (patch.terminology) {
      cfg.terminology = {
        ...cfg.terminology,
        ...patch.terminology,
      };
    }
    if (Array.isArray(patch.customerSegments) && patch.customerSegments.length > 0) {
      cfg.customerSegments = patch.customerSegments.map((s) => String(s).trim()).filter(Boolean);
    }
    if (Array.isArray(patch.interactionCategories) && patch.interactionCategories.length > 0) {
      cfg.interactionCategories = patch.interactionCategories
        .map((s) => String(s).trim())
        .filter(Boolean);
    }
    if (Array.isArray(patch.issueCategories) && patch.issueCategories.length > 0) {
      cfg.issueCategories = patch.issueCategories.map((s) => String(s).trim()).filter(Boolean);
    }
    if (patch.healthWeights) {
      cfg.healthWeights = {
        interactionSentiment: Math.max(0, Number(patch.healthWeights.interactionSentiment) || 0),
        openIssueSeverity: Math.max(0, Number(patch.healthWeights.openIssueSeverity) || 0),
        resolutionPerformance: Math.max(0, Number(patch.healthWeights.resolutionPerformance) || 0),
        overdueCommitments: Math.max(0, Number(patch.healthWeights.overdueCommitments) || 0),
        engagementFrequency: Math.max(0, Number(patch.healthWeights.engagementFrequency) || 0),
        unresolvedRequirements: Math.max(0, Number(patch.healthWeights.unresolvedRequirements) || 0),
      };
    }
    if (patch.escalationThresholds) {
      cfg.escalationThresholds = {
        ...cfg.escalationThresholds,
        ...patch.escalationThresholds,
      };
    }
    if (patch.notifications) {
      cfg.notifications = {
        ...cfg.notifications,
        ...patch.notifications,
      };
    }
    if (Array.isArray(patch.rolePermissions) && patch.rolePermissions.length > 0) {
      cfg.rolePermissions = patch.rolePermissions;
    }
    cfg.updatedAt = new Date().toISOString();

    this.appendAudit(
      'CONFIG_UPDATED',
      'Configuration',
      cfg.id,
      `Updated organization configuration (${cfg.organizationName} / ${cfg.primaryIndustry}) and recalculated portfolio health.`
    );
    this.save();
    return cfg;
  }

  public unifiedSearch(query: string): {
    accounts: AccountRecord[];
    contacts: AccountContact[];
    interactions: InteractionRecord[];
    issues: IssueRecord[];
    commitments: CommitmentRecord[];
  } {
    const q = query.trim().toLowerCase();
    if (!q) {
      return { accounts: [], contacts: [], interactions: [], issues: [], commitments: [] };
    }
    return {
      accounts: this.state.accounts
        .filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.industry.toLowerCase().includes(q) ||
            a.segment.toLowerCase().includes(q) ||
            a.ownerName.toLowerCase().includes(q) ||
            a.summary.toLowerCase().includes(q)
        )
        .slice(0, 10),
      contacts: this.state.contacts
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.title.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q)
        )
        .slice(0, 10),
      interactions: this.state.interactions
        .filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.rawContent.toLowerCase().includes(q) ||
            i.analysis.executiveSummary.toLowerCase().includes(q) ||
            i.analysis.keyTopics.some((t) => t.toLowerCase().includes(q))
        )
        .slice(0, 10),
      issues: this.state.issues
        .filter(
          (i) =>
            i.id.toLowerCase().includes(q) ||
            i.title.toLowerCase().includes(q) ||
            i.description.toLowerCase().includes(q) ||
            i.category.toLowerCase().includes(q) ||
            i.ownerName.toLowerCase().includes(q)
        )
        .slice(0, 10),
      commitments: this.state.commitments
        .filter(
          (c) =>
            c.id.toLowerCase().includes(q) ||
            c.description.toLowerCase().includes(q) ||
            c.ownerName.toLowerCase().includes(q) ||
            c.evidence.toLowerCase().includes(q)
        )
        .slice(0, 10),
    };
  }

  public resetDemoWorkspace(): MciWorkspacePayload {
    this.state = createDemoWorkspaceSeed();
    this.appendAudit(
      'WORKSPACE_RESET',
      'Workspace',
      DEMO_ORG_ID,
      'Demo Workspace reset to initial multi-industry baseline.'
    );
    this.save();
    return this.getBootstrap();
  }
}

export const defaultMciStore = new MciStore({ persistToDisk: true });
