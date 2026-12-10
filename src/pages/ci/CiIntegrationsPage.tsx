import React from 'react';
import { Activity, Database } from 'lucide-react';
import { useCi } from '../../context/CiContext';
import {
  Banner,
  Button,
  formatLabel,
  formatShortDate,
  Panel,
  SectionHeader,
  StatusText,
} from '../../components/ui/Primitives';

export function CiIntegrationsPage() {
  const { workspace, busyAction, checkConnectorHealth } = useCi();
  const connectors = workspace?.connectors || [];
  const crmRecords = workspace?.sandboxCrmRecords || [];
  const erpRecords = workspace?.sandboxErpRecords || [];
  const syncLogs = workspace?.connectorSyncLogs || [];

  return (
    <div className="space-y-6">
      <Banner
        tone="info"
        title="Sandbox vs Future Enterprise Ecosystem"
        message="MyMark Sandbox CRM and MyMark Sandbox ERP are operational with clearly labeled sandbox records to prove real correlation and write-back. MyMark ERP, RevOps, ProcureIQ, and SalesOps IQ are explicitly labeled Not Connected until live credentials are provisioned."
      />

      {/* Connector Registry */}
      <Panel>
        <SectionHeader
          title="Enterprise Connector Registry"
          description="Provider-independent connector contracts with explicit connection status, scopes, and health verification."
        />
        <div className="divide-y divide-slate-100">
          {connectors.map((conn) => (
            <div
              key={conn.connectorId}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{conn.name}</span>
                  <StatusText
                    tone={
                      conn.status === 'connected'
                        ? 'ok'
                        : conn.status === 'sandbox'
                          ? 'warn'
                          : 'neutral'
                    }
                    label={
                      conn.status === 'sandbox'
                        ? 'Sandbox Operational'
                        : conn.status === 'connected'
                          ? 'Connected'
                          : 'Not Connected'
                    }
                  />
                </div>
                <p className="text-slate-600">{conn.healthMessage}</p>
                <p className="text-[11px] text-slate-500 font-mono">
                  Scopes: {conn.scopes.join(', ')}
                  {conn.availableRecordCount > 0 ? ` · Records: ${conn.availableRecordCount}` : ''}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={busyAction === `health_${conn.connectorId}`}
                onClick={() => void checkConnectorHealth(conn.connectorId)}
              >
                <Activity className="w-3.5 h-3.5" />
                Run Health Check
              </Button>
            </div>
          ))}
        </div>
      </Panel>

      {/* Live Sandbox CRM & ERP Record Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Panel>
          <SectionHeader
            title="MyMark Sandbox CRM Records"
            description="Verified customer profiles and confirmed SBX-CASE-* tickets written back by MyMark."
          />
          <div className="divide-y divide-slate-100 text-xs">
            {crmRecords.map((rec) => (
              <div key={rec.recordId} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-blue-700" />
                    {rec.customerName} ({rec.customerId})
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">{rec.region}</span>
                </div>
                <p className="font-mono text-[11px] text-slate-500">
                  Phone: {rec.verifiedPhone} · Email: {rec.verifiedEmail}
                </p>
                <p className="text-slate-600">
                  Status: {rec.accountStatus} · Open Cases:{' '}
                  <strong>{rec.existingCases.length}</strong>
                </p>
                {rec.existingCases.map((c) => (
                  <div
                    key={c.caseId}
                    className="rounded border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-emerald-950 font-mono text-[11px]"
                  >
                    {c.caseId} [{c.department}] — {c.title}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <SectionHeader
            title="MyMark Sandbox ERP Records"
            description="Authoritative application and order states used for SLA breach and contradiction verification."
          />
          <div className="divide-y divide-slate-100 text-xs">
            {erpRecords.map((erp) => (
              <div key={erp.recordId} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold font-mono text-slate-900">
                    {erp.applicationId} ({erp.customerId})
                  </span>
                  <StatusText
                    tone={erp.slaBreached ? 'error' : 'ok'}
                    label={erp.slaBreached ? 'SLA Breached' : 'Within SLA'}
                  />
                </div>
                <p className="text-slate-800 font-medium">{erp.productName}</p>
                <p className="text-slate-600">
                  Status: <strong>{erp.operationalStatus}</strong> · Elapsed:{' '}
                  {erp.elapsedHoursSinceUpdate}h / {erp.slaTargetHours}h SLA
                </p>
                <p className="text-[11px] text-slate-500">{erp.notes}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* Sync Logs */}
      <Panel>
        <SectionHeader
          title="Connector Sync & Lookup Log"
          description="Recent health checks, verified context lookups, and confirmed Sandbox CRM write-backs."
        />
        <div className="divide-y divide-slate-100 text-xs">
          {syncLogs.length === 0 ? (
            <p className="p-5 text-slate-500">No connector sync events yet.</p>
          ) : (
            syncLogs.slice(0, 12).map((log) => (
              <div
                key={log.logId}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="font-semibold text-slate-900">{log.connectorName}</span>
                  <span className="text-slate-400"> · </span>
                  <span className="font-mono text-[11px] text-slate-600">
                    {formatLabel(log.operation)}
                  </span>
                  <p className="text-slate-600 mt-0.5">{log.detail}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 shrink-0">
                  {formatShortDate(log.timestamp)}
                </span>
              </div>
            ))
          )}
        </div>
      </Panel>
    </div>
  );
}
