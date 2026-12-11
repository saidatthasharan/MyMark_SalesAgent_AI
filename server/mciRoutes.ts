import { Router, Request, Response } from 'express';
import {
  CommitmentStatus,
  IndustryName,
  InteractionChannel,
  IssueSeverity,
  IssueWorkflowStatus,
  RelationshipStatus,
  UrgencyLevel,
} from '../src/types/mci';
import { defaultMciStore, MciStore } from './mciStore';

const VALID_INDUSTRIES: IndustryName[] = [
  'Healthcare & HealthTech',
  'Enterprise SaaS',
  'Manufacturing & Industrial Tech',
  'Banking & Financial Services',
  'Retail & E-Commerce',
  'Logistics & Supply Chain',
  'Telecommunications',
  'Professional Services',
];

const VALID_CHANNELS: InteractionChannel[] = [
  'Meeting Transcript',
  'Call Transcript',
  'Support Conversation',
  'Email',
  'Chat Conversation',
  'Manual Note',
];

const VALID_STATUSES: RelationshipStatus[] = [
  'Onboarding',
  'Active',
  'Expansion',
  'At Risk',
  'Executive Review',
  'Renewal',
];

const VALID_URGENCIES: UrgencyLevel[] = ['Low', 'Medium', 'High', 'Critical'];
const VALID_SEVERITIES: IssueSeverity[] = ['Low', 'Medium', 'High', 'Critical'];
const VALID_ISSUE_STATUSES: IssueWorkflowStatus[] = [
  'New',
  'Acknowledged',
  'In Progress',
  'Pending Customer',
  'Escalated',
  'Resolved',
  'Closed',
];
const VALID_COMMITMENT_STATUSES: CommitmentStatus[] = [
  'Open',
  'In Progress',
  'Overdue',
  'Completed',
  'Cancelled',
];

export function createMciRouter(store: MciStore = defaultMciStore): Router {
  const router = Router();

  // Bootstrap entire workspace payload
  router.get('/bootstrap', (_req: Request, res: Response) => {
    res.json(store.getBootstrap());
  });

  // Reset Demo Workspace
  router.post('/reset', (_req: Request, res: Response) => {
    res.json(store.resetDemoWorkspace());
  });

  // Unified search
  router.get('/search', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : '';
    res.json({ query: q, results: store.unifiedSearch(q) });
  });

  // Accounts CRUD
  router.post('/accounts', (req: Request, res: Response) => {
    const body = req.body ?? {};
    if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.length > 140) {
      res.status(400).json({ error: 'Account name must be between 2 and 140 characters.' });
      return;
    }
    const industry: IndustryName = VALID_INDUSTRIES.includes(body.industry)
      ? body.industry
      : 'Enterprise SaaS';
    const relationshipStatus: RelationshipStatus = VALID_STATUSES.includes(body.relationshipStatus)
      ? body.relationshipStatus
      : 'Active';

    const created = store.createAccount({
      name: body.name,
      industry,
      segment: typeof body.segment === 'string' ? body.segment : 'Enterprise',
      ownerId: typeof body.ownerId === 'string' ? body.ownerId : '',
      relationshipStatus,
      region: typeof body.region === 'string' ? body.region : 'North America',
      summary: typeof body.summary === 'string' ? body.summary.slice(0, 1000) : '',
      primaryContact:
        body.primaryContact && typeof body.primaryContact === 'object'
          ? {
              name: String(body.primaryContact.name || '').slice(0, 100),
              title: String(body.primaryContact.title || '').slice(0, 100),
              email: String(body.primaryContact.email || '').slice(0, 140),
              phone: String(body.primaryContact.phone || '').slice(0, 40),
            }
          : undefined,
    });

    res.status(201).json({
      ...created,
      workspace: store.getBootstrap(),
    });
  });

  router.patch('/accounts/:id', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const updated = store.updateAccount(String(req.params.id), {
      name: typeof body.name === 'string' ? body.name.slice(0, 140) : undefined,
      industry: VALID_INDUSTRIES.includes(body.industry) ? body.industry : undefined,
      segment: typeof body.segment === 'string' ? body.segment.slice(0, 60) : undefined,
      ownerId: typeof body.ownerId === 'string' ? body.ownerId : undefined,
      relationshipStatus: VALID_STATUSES.includes(body.relationshipStatus)
        ? body.relationshipStatus
        : undefined,
      region: typeof body.region === 'string' ? body.region.slice(0, 80) : undefined,
      summary: typeof body.summary === 'string' ? body.summary.slice(0, 1000) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ account: updated, workspace: store.getBootstrap() });
  });

  // Ingest & AI-Analyze Interaction
  router.post('/interactions/analyze', async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      if (typeof body.accountId !== 'string' || !body.accountId.trim()) {
        res.status(400).json({ error: 'Please select a customer account.' });
        return;
      }
      if (typeof body.title !== 'string' || body.title.trim().length < 2 || body.title.length > 180) {
        res.status(400).json({ error: 'Interaction title must be between 2 and 180 characters.' });
        return;
      }
      if (
        typeof body.rawContent !== 'string' ||
        body.rawContent.trim().length < 20 ||
        body.rawContent.length > 40000
      ) {
        res
          .status(400)
          .json({ error: 'Interaction transcript/content must be between 20 and 40,000 characters.' });
        return;
      }

      const channel: InteractionChannel = VALID_CHANNELS.includes(body.channel)
        ? body.channel
        : 'Meeting Transcript';
      const participants = Array.isArray(body.participants)
        ? body.participants.map((p: unknown) => String(p).slice(0, 100)).filter(Boolean)
        : typeof body.participants === 'string'
          ? body.participants
              .split(',')
              .map((p: string) => p.trim().slice(0, 100))
              .filter(Boolean)
          : [];

      const interaction = await store.ingestAndAnalyzeInteraction({
        accountId: body.accountId,
        title: body.title,
        channel,
        category:
          typeof body.category === 'string' && body.category.trim()
            ? body.category.slice(0, 80)
            : 'Executive Business Review',
        occurredAt: typeof body.occurredAt === 'string' ? body.occurredAt : undefined,
        participants,
        ownerId: typeof body.ownerId === 'string' ? body.ownerId : undefined,
        sourceFileName:
          typeof body.sourceFileName === 'string' ? body.sourceFileName.slice(0, 140) : undefined,
        rawContent: body.rawContent,
        forceFallback: body.forceFallback === true,
      });

      if (!interaction) {
        res.status(404).json({ error: 'Selected customer account was not found.' });
        return;
      }

      res.status(201).json({
        interaction,
        workspace: store.getBootstrap(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to analyze interaction.';
      res.status(500).json({ error: message.slice(0, 240) });
    }
  });

  // Human edit of interaction analysis
  router.patch('/interactions/:id/analysis', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const updated = store.updateInteractionAnalysis(String(req.params.id), {
      executiveSummary:
        typeof body.executiveSummary === 'string' ? body.executiveSummary.slice(0, 1200) : undefined,
      customerIntent:
        typeof body.customerIntent === 'string' ? body.customerIntent.slice(0, 300) : undefined,
      overallSentiment: ['Positive', 'Neutral', 'Mixed', 'Negative'].includes(body.overallSentiment)
        ? body.overallSentiment
        : undefined,
      sentimentScore: typeof body.sentimentScore === 'number' ? body.sentimentScore : undefined,
      urgency: VALID_URGENCIES.includes(body.urgency) ? body.urgency : undefined,
      keyTopics: Array.isArray(body.keyTopics) ? body.keyTopics : undefined,
      unresolvedQuestions: Array.isArray(body.unresolvedQuestions)
        ? body.unresolvedQuestions
        : undefined,
      recommendedNextActions: Array.isArray(body.recommendedNextActions)
        ? body.recommendedNextActions
        : undefined,
      humanReviewed: body.humanReviewed === true ? true : undefined,
    });

    if (!updated) {
      res.status(404).json({ error: 'Interaction not found.' });
      return;
    }

    res.json({ interaction: updated, workspace: store.getBootstrap() });
  });

  // Human Approval: Convert extracted proposals into live Issues & Commitments + Recalculate Health
  router.post('/interactions/:id/approve', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const issuesToCreate = Array.isArray(body.issuesToCreate)
      ? body.issuesToCreate
          .filter((x: unknown): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
          .slice(0, 10)
          .map((x: Record<string, unknown>) => ({
            proposalId: typeof x.proposalId === 'string' ? x.proposalId : undefined,
            title: String(x.title || 'Customer Issue').slice(0, 180),
            description: String(x.description || '').slice(0, 800),
            category: String(x.category || 'Technical Integration').slice(0, 80),
            priority: VALID_URGENCIES.includes(x.priority as UrgencyLevel)
              ? (x.priority as UrgencyLevel)
              : 'Medium',
            severity: VALID_SEVERITIES.includes(x.severity as IssueSeverity)
              ? (x.severity as IssueSeverity)
              : 'Medium',
            ownerId: typeof x.ownerId === 'string' ? x.ownerId : undefined,
            targetResolutionDate:
              typeof x.targetResolutionDate === 'string' ? x.targetResolutionDate : undefined,
          }))
      : [];

    const commitmentsToCreate = Array.isArray(body.commitmentsToCreate)
      ? body.commitmentsToCreate
          .filter((x: unknown): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
          .slice(0, 10)
          .map((x: Record<string, unknown>) => ({
            proposalId: typeof x.proposalId === 'string' ? x.proposalId : undefined,
            description: String(x.description || '').slice(0, 400),
            ownerName: String(x.ownerName || 'Account Owner').slice(0, 100),
            ownerParty: (x.ownerParty === 'Customer' ? 'Customer' : 'Internal Team') as
              | 'Internal Team'
              | 'Customer',
            dueDate:
              typeof x.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.dueDate)
                ? x.dueDate
                : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
            priority: VALID_URGENCIES.includes(x.priority as UrgencyLevel)
              ? (x.priority as UrgencyLevel)
              : 'Medium',
            evidence: typeof x.evidence === 'string' ? x.evidence.slice(0, 320) : undefined,
          }))
      : [];

    const result = store.approveInteractionActions(String(req.params.id), {
      issuesToCreate,
      commitmentsToCreate,
    });

    if (!result) {
      res.status(404).json({ error: 'Interaction not found.' });
      return;
    }

    res.status(201).json({
      ...result,
      workspace: store.getBootstrap(),
    });
  });

  // Issues CRUD
  router.post('/issues', (req: Request, res: Response) => {
    const body = req.body ?? {};
    if (typeof body.accountId !== 'string' || !body.accountId.trim()) {
      res.status(400).json({ error: 'Account ID is required.' });
      return;
    }
    if (typeof body.title !== 'string' || body.title.trim().length < 3) {
      res.status(400).json({ error: 'Issue title must be at least 3 characters.' });
      return;
    }

    const created = store.createIssue({
      accountId: body.accountId,
      title: body.title.slice(0, 180),
      description: typeof body.description === 'string' ? body.description.slice(0, 1200) : '',
      category: typeof body.category === 'string' ? body.category.slice(0, 80) : 'Technical Integration',
      priority: VALID_URGENCIES.includes(body.priority) ? body.priority : 'Medium',
      severity: VALID_SEVERITIES.includes(body.severity) ? body.severity : 'Medium',
      ownerId: typeof body.ownerId === 'string' ? body.ownerId : undefined,
      targetResolutionDate:
        typeof body.targetResolutionDate === 'string' && body.targetResolutionDate
          ? body.targetResolutionDate
          : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      linkedInteractionIds: Array.isArray(body.linkedInteractionIds)
        ? body.linkedInteractionIds.map(String)
        : [],
    });

    if (!created) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.status(201).json({ issue: created, workspace: store.getBootstrap() });
  });

  router.patch('/issues/:id', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const updated = store.updateIssue(String(req.params.id), {
      title: typeof body.title === 'string' ? body.title.slice(0, 180) : undefined,
      description: typeof body.description === 'string' ? body.description.slice(0, 1200) : undefined,
      category: typeof body.category === 'string' ? body.category.slice(0, 80) : undefined,
      priority: VALID_URGENCIES.includes(body.priority) ? body.priority : undefined,
      severity: VALID_SEVERITIES.includes(body.severity) ? body.severity : undefined,
      ownerId: typeof body.ownerId === 'string' ? body.ownerId : undefined,
      targetResolutionDate:
        typeof body.targetResolutionDate === 'string' ? body.targetResolutionDate : undefined,
      status: VALID_ISSUE_STATUSES.includes(body.status) ? body.status : undefined,
      rootCause: typeof body.rootCause === 'string' ? body.rootCause.slice(0, 800) : undefined,
      resolutionNotes:
        typeof body.resolutionNotes === 'string' ? body.resolutionNotes.slice(0, 1200) : undefined,
      timelineNote:
        typeof body.timelineNote === 'string' ? body.timelineNote.slice(0, 400) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Issue not found.' });
      return;
    }
    res.json({ issue: updated, workspace: store.getBootstrap() });
  });

  // Commitments CRUD
  router.post('/commitments', (req: Request, res: Response) => {
    const body = req.body ?? {};
    if (typeof body.accountId !== 'string' || !body.accountId.trim()) {
      res.status(400).json({ error: 'Account ID is required.' });
      return;
    }
    if (typeof body.description !== 'string' || body.description.trim().length < 4) {
      res.status(400).json({ error: 'Commitment description must be at least 4 characters.' });
      return;
    }

    const created = store.createCommitment({
      accountId: body.accountId,
      sourceInteractionId:
        typeof body.sourceInteractionId === 'string' ? body.sourceInteractionId : undefined,
      description: body.description.slice(0, 400),
      ownerName: typeof body.ownerName === 'string' ? body.ownerName.slice(0, 100) : '',
      ownerParty: body.ownerParty === 'Customer' ? 'Customer' : 'Internal Team',
      dueDate:
        typeof body.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate)
          ? body.dueDate
          : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      priority: VALID_URGENCIES.includes(body.priority) ? body.priority : 'Medium',
      evidence: typeof body.evidence === 'string' ? body.evidence.slice(0, 320) : undefined,
    });

    if (!created) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.status(201).json({ commitment: created, workspace: store.getBootstrap() });
  });

  router.patch('/commitments/:id', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const updated = store.updateCommitment(String(req.params.id), {
      description: typeof body.description === 'string' ? body.description.slice(0, 400) : undefined,
      ownerName: typeof body.ownerName === 'string' ? body.ownerName.slice(0, 100) : undefined,
      ownerParty:
        body.ownerParty === 'Customer' || body.ownerParty === 'Internal Team'
          ? body.ownerParty
          : undefined,
      dueDate:
        typeof body.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate)
          ? body.dueDate
          : undefined,
      priority: VALID_URGENCIES.includes(body.priority) ? body.priority : undefined,
      status: VALID_COMMITMENT_STATUSES.includes(body.status) ? body.status : undefined,
      completionNotes:
        typeof body.completionNotes === 'string' ? body.completionNotes.slice(0, 600) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Commitment not found.' });
      return;
    }
    res.json({ commitment: updated, workspace: store.getBootstrap() });
  });

  // Organization Configuration Studio
  router.put('/config', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const updated = store.updateConfig(body);
    res.json({ config: updated, workspace: store.getBootstrap() });
  });

  return router;
}
