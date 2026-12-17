import React, { useMemo } from 'react';
import { useCi } from '../../context/CiContext';
import { ConnectorConfigSummary } from '../../types/ci';
import {
  Banner,
  Button,
  CollapsibleSection,
  Panel,
  SectionHeader,
  StatusText,
  formatShortDate,
} from '../../components/ui/Primitives';
import { getConnectorStatusMeta } from '../../lib/businessLabels';

function describeConnectorRole(connector: ConnectorConfigSummary): {
  exchanged: string;
  enables: string;
} {
  switch (connector.group) {
    case 'mymark_crm':
      return {
        exchanged: 'Matches customer account details and sends approved conversation summaries.',
        enables: 'Keeps account teams informed without manually copying notes into MyMark CRM.',
      };
    case 'mymark_resolveiq':
      return {
        exchanged: 'Sends approved customer issues, priority levels and supporting conversation quotes.',
        enables: 'Helps support teams track and resolve escalated issues inside MyMark ResolveIQ.',
      };
    case 'sandbox_crm_erp':
      return {
        exchanged: 'Reads practice customer & order records and receives sandbox test handoffs.',
        enables: 'Lets teams test end-to-end approvals safely without touching live customer data.',
      };
    case 'external_ai_voice':
    case 'webhook_providers':
      return {
        exchanged: 'Receives completed call, meeting, email or chat transcripts for analysis.',
        enables: 'Automatically turns finished customer conversations into plain-English insights.',
      };
    default:
      return {
        exchanged: 'Planned future connection within the broader MyMark business suite.',
        enables: 'Will extend conversation insights to additional operational systems once enabled.',
      };
  }
}

export function CiIntegrationsPage() {
  const { workspace, navigateToActions } = useCi();

  const handoffStats = useMemo(() => {
    const handoffs = workspace?.handoffs ?? [];
    const crmHandoffs = handoffs.filter((h) => h.handoffType === 'crm_activity');
    const resolveIqHandoffs = handoffs.filter((h) => h.handoffType === 'resolveiq_issue');
    return {
      crmCount: crmHandoffs.length,
      crmLastAt: crmHandoffs[0]?.createdAt ?? null,
      resolveIqCount: resolveIqHandoffs.length,
      resolveIqLastAt: resolveIqHandoffs[0]?.createdAt ?? null,
    };
  }, [workspace]);

  const groupedConnectors = useMemo(() => {
    const connectors = workspace?.connectors ?? [];
    return [
      {
        title: 'Core MyMark Business Systems',
        description: 'Official MyMark systems for customer records and issue resolution.',
        items: connectors.filter(
          (c) => c.group === 'mymark_crm' || c.group === 'mymark_resolveiq'
        ),
      },
      {
        title: 'Practice Sandbox Connectors',
        description: 'Safe local adapters used to verify workflows before connecting live systems.',
        items: connectors.filter((c) => c.group === 'sandbox_crm_erp'),
      },
      {
        title: 'Conversation Channels & Sources',
        description: 'External calling, meeting, email and messaging platforms that send transcripts.',
        items: connectors.filter(
          (c) => c.group === 'external_ai_voice' || c.group === 'webhook_providers'
        ),
      },
      {
        title: 'Planned Ecosystem Connections',
        description: 'Future MyMark suite modules — not yet connected in this workspace.',
        items: connectors.filter((c) => c.group === 'future_enterprise'),
      },
    ].filter((g) => g.items.length > 0);
  }, [workspace]);

  if (!workspace) return null;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Connected Business Systems
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            See which systems exchange information with MyMark Conversation Intelligence and their
            verified connection status.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigateToActions('all')}>
          View approved handoffs
        </Button>
      </div>

      {/* Honest Environment Disclosure */}
      <Banner
        tone="info"
        title="Verified status only"
        message="MyMark only marks a system as Connected after a live connection is configured and verified. Practice connectors are clearly marked as Sandbox mode."
      />

      {/* Ecosystem Role Overview */}
      <Panel className="p-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-slate-900">MyMark Conversation Intelligence</p>
            <p className="text-slate-600 leading-relaxed">
              Analyses completed conversations, highlights concerns and recommends approved next
              steps.
            </p>
          </div>
          <div className="space-y-1 md:border-l md:border-slate-200/80 md:pl-5">
            <p className="font-semibold text-slate-900">MyMark CRM</p>
            <p className="text-slate-600 leading-relaxed">
              Your source of truth for customer records and commercial history. Receives approved
              conversation summaries.
            </p>
          </div>
          <div className="space-y-1 md:border-l md:border-slate-200/80 md:pl-5">
            <p className="font-semibold text-slate-900">MyMark ResolveIQ</p>
            <p className="text-slate-600 leading-relaxed">
              Your issue resolution platform for tracking escalations, assignments and service
              timelines.
            </p>
          </div>
        </div>
      </Panel>

      {/* Connector Groups */}
      {groupedConnectors.map((group) => (
        <Panel key={group.title}>
          <SectionHeader title={group.title} description={group.description} />
          <div className="divide-y divide-slate-200/80">
            {group.items.map((connector) => {
              const statusMeta = getConnectorStatusMeta(connector.status);
              const role = describeConnectorRole(connector);
              const deliveryInfo =
                connector.group === 'mymark_crm'
                  ? handoffStats.crmCount > 0
                    ? `${handoffStats.crmCount} summary delivered (sandbox)${handoffStats.crmLastAt ? ` · Last sent ${formatShortDate(handoffStats.crmLastAt)}` : ''}`
                    : 'No summaries sent yet'
                  : connector.group === 'mymark_resolveiq'
                    ? handoffStats.resolveIqCount > 0
                      ? `${handoffStats.resolveIqCount} issue handoff delivered (sandbox)${handoffStats.resolveIqLastAt ? ` · Last sent ${formatShortDate(handoffStats.resolveIqLastAt)}` : ''}`
                      : 'No issues handed off yet'
                    : connector.lastCheckedAt
                      ? `Last checked ${formatShortDate(connector.lastCheckedAt)}`
                      : 'Not configured yet';

              return (
                <div key={connector.connectorId} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-sm font-semibold text-slate-900">{connector.name}</h3>
                        <StatusText tone={statusMeta.tone} label={statusMeta.label} />
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{deliveryInfo}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">
                        Information exchanged
                      </p>
                      <p className="text-slate-700 mt-0.5 leading-relaxed">{role.exchanged}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">What this enables</p>
                      <p className="text-slate-700 mt-0.5 leading-relaxed">{role.enables}</p>
                    </div>
                  </div>

                  <div className="-mx-5 -mb-5">
                    <CollapsibleSection
                      title="Setup & technical details"
                      summary={connector.environmentLabel}
                    >
                      <div className="space-y-2 text-xs text-slate-600">
                        <p>{connector.notes}</p>
                        {connector.capabilities.length > 0 && (
                          <p>
                            <span className="font-medium text-slate-800">Capabilities:</span>{' '}
                            {connector.capabilities.join(' · ')}
                          </p>
                        )}
                        {connector.endpointSummary && (
                          <p className="font-mono text-[11px] text-slate-600">
                            Endpoint: {connector.endpointSummary}
                          </p>
                        )}
                      </div>
                    </CollapsibleSection>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      ))}
    </div>
  );
}
