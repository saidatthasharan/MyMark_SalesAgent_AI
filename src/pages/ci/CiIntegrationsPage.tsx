import React from 'react';
import { useCi } from '../../context/CiContext';
import { ConnectorGroup, ConnectorStatus } from '../../types/ci';
import {
  Banner,
  formatLabel,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

const GROUP_META: { group: ConnectorGroup; title: string; subtitle: string }[] = [
  {
    group: 'mymark_crm',
    title: 'MyMark CRM Integration Boundary',
    subtitle: 'Account/contact master lookup by verified ID & approved activity publication.',
  },
  {
    group: 'mymark_resolveiq',
    title: 'MyMark ResolveIQ Integration Boundary',
    subtitle: 'Approval-gated issue handoff carrying priority, SLA targets, and verified evidence.',
  },
  {
    group: 'sandbox_crm_erp',
    title: 'Sandbox CRM & ERP Connectors',
    subtitle: 'Deterministic sandbox store powering end-to-end verification without live production writes.',
  },
  {
    group: 'external_ai_voice',
    title: 'External AI Voice Providers',
    subtitle: 'Inbound completed-call transcript ingestion from third-party calling agents.',
  },
  {
    group: 'webhook_providers',
    title: 'Webhook Providers',
    subtitle: 'HMAC-SHA256 verified ingestion gateway with replay-window and deduplication guards.',
  },
  {
    group: 'future_enterprise',
    title: 'Future Enterprise Integrations',
    subtitle: 'Planned MyMark ecosystem extensions (explicitly marked Not Connected).',
  },
];

function toneForConnectorStatus(status: ConnectorStatus): 'ok' | 'accent' | 'warn' | 'error' | 'neutral' {
  switch (status) {
    case 'connected':
      return 'ok';
    case 'sandbox':
      return 'accent';
    case 'configuration_required':
      return 'warn';
    case 'connection_failed':
      return 'error';
    case 'not_connected':
    default:
      return 'neutral';
  }
}

export function CiIntegrationsPage() {
  const { workspace } = useCi();
  const connectors = workspace?.connectors || [];

  return (
    <div className="space-y-6">
      <Banner
        tone="info"
        title="Honest Integration Status & Ownership Boundaries"
        message="MyMark Conversation Intelligence integrates with MyMark CRM and MyMark ResolveIQ through clean adapter contracts. Until live API endpoints and credentials are provisioned, approved syncs run strictly against Sandbox adapters (SBX-CRM-ACT-* and SBX-RIQ-*) and never report live production sync."
      />

      <div className="space-y-5">
        {GROUP_META.map((grp) => {
          const items = connectors.filter((c) => c.group === grp.group);
          if (items.length === 0) return null;
          return (
            <Panel key={grp.group}>
              <SectionHeader title={grp.title} description={grp.subtitle} />
              <div className="divide-y divide-slate-100">
                {items.map((conn) => (
                  <div key={conn.connectorId} className="p-5 space-y-3 text-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{conn.name}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{conn.environmentLabel}</p>
                      </div>
                      <StatusText
                        tone={toneForConnectorStatus(conn.status)}
                        label={formatLabel(conn.status)}
                      />
                    </div>

                    <p className="text-slate-600 leading-relaxed">{conn.notes}</p>

                    {conn.endpointSummary && (
                      <p className="text-[11px] font-mono text-slate-500">
                        Endpoint / Requirement: {conn.endpointSummary}
                      </p>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-800">Capabilities</p>
                        <ul className="space-y-1 text-slate-600">
                          {conn.capabilities.map((cap, idx) => (
                            <li key={idx}>• {cap}</li>
                          ))}
                        </ul>
                      </div>
                      {conn.supportedContracts && conn.supportedContracts.length > 0 && (
                        <div className="space-y-1">
                          <p className="font-semibold text-slate-800">Adapter / API Contract</p>
                          <ul className="space-y-1 font-mono text-[11px] text-slate-600">
                            {conn.supportedContracts.map((ct, idx) => (
                              <li key={idx}>• {ct}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
