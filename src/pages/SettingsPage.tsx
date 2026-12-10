import React, { useEffect, useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  Banner,
  Button,
  EmptyState,
  formatShortDate,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
  StatusText,
} from '../components/ui/Primitives';

export function SettingsPage() {
  const { profile, user, persistenceMode, auditLogs, saveUserSettings } = useWorkspace();

  const [displayName, setDisplayName] = useState(profile?.displayName || 'Workspace Operator');
  const [workspaceName, setWorkspaceName] = useState(
    profile?.workspaceName || 'MyMark SalesOps IQ'
  );
  const [compactDensity, setCompactDensity] = useState(Boolean(profile?.compactDensity));
  const [autoSummarize, setAutoSummarize] = useState(profile?.autoSummarize !== false);
  const [retentionDays, setRetentionDays] = useState<number>(profile?.retentionDays || 90);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setWorkspaceName(profile.workspaceName);
      setCompactDensity(profile.compactDensity);
      setAutoSummarize(profile.autoSummarize);
      setRetentionDays(profile.retentionDays);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await saveUserSettings({
        displayName: displayName.trim() || 'Workspace Operator',
        workspaceName: workspaceName.trim() || 'MyMark SalesOps IQ',
        compactDensity,
        autoSummarize,
        retentionDays: Math.max(7, Math.min(365, Number(retentionDays) || 90)),
      });
      setFeedback({ tone: 'success', msg: 'Workspace settings saved.' });
    } catch (err) {
      setFeedback({
        tone: 'error',
        msg: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <Banner
          tone={feedback.tone}
          message={feedback.msg}
          action={
            <Button variant="ghost" size="sm" onClick={() => setFeedback(null)}>
              Dismiss
            </Button>
          }
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Workspace & Data Retention Form */}
        <form onSubmit={handleSave} className="lg:col-span-7">
          <Panel>
            <SectionHeader
              title="Workspace & Retention Configuration"
              description="Operator profile, display preferences, and conversation retention controls."
              action={
                <Button type="submit" variant="primary" size="sm" loading={saving}>
                  <Save className="w-3.5 h-3.5" />
                  Save Settings
                </Button>
              }
            />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <InputLabel htmlFor="set-workspace">Workspace Name</InputLabel>
                  <input
                    id="set-workspace"
                    type="text"
                    required
                    maxLength={120}
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <InputLabel htmlFor="set-display">Operator Display Name</InputLabel>
                  <input
                    id="set-display"
                    type="text"
                    required
                    maxLength={120}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <InputLabel htmlFor="set-email">Account Email</InputLabel>
                  <input
                    id="set-email"
                    type="text"
                    disabled
                    value={user?.email || profile?.email || 'session-preview@mymark.local'}
                    className={`${INPUT_CLASS} bg-slate-50 text-slate-500`}
                  />
                </div>
                <div>
                  <InputLabel htmlFor="set-retention" hint="7 to 365 days">
                    Transcript Retention Policy (Days)
                  </InputLabel>
                  <input
                    id="set-retention"
                    type="number"
                    min={7}
                    max={365}
                    value={retentionDays}
                    onChange={(e) => setRetentionDays(Number(e.target.value))}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200/80 space-y-2.5 text-xs text-slate-700">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSummarize}
                    onChange={(e) => setAutoSummarize(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Recommend structured summary generation prior to specialist handoff
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={compactDensity}
                    onChange={(e) => setCompactDensity(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Prefer compact operational table density
                </label>
              </div>
            </div>
          </Panel>
        </form>

        {/* Security & Compliance Posture */}
        <Panel className="lg:col-span-5">
          <SectionHeader
            title="Security & Privacy Controls"
            description="Verified runtime safeguards active for this workspace."
          />
          <div className="divide-y divide-slate-200/80 text-xs">
            <div className="px-5 py-3 flex items-center justify-between gap-3">
              <span className="text-slate-600">Authentication</span>
              <StatusText
                tone={persistenceMode === 'firestore' ? 'ok' : 'warn'}
                label={
                  persistenceMode === 'firestore'
                    ? `Google Verified (${profile?.role || 'operator'})`
                    : 'Unauthenticated Preview'
                }
              />
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-3">
              <span className="text-slate-600">API Key Isolation</span>
              <StatusText tone="ok" label="Server-side Only" />
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-3">
              <span className="text-slate-600">Lead PII Isolation</span>
              <StatusText tone="ok" label="Owner-scoped Rules" />
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-3">
              <span className="text-slate-600">Credential & OTP Blocking</span>
              <StatusText tone="ok" label="Pre + Post Enforced" />
            </div>
            <div className="px-5 py-3 flex items-center justify-between gap-3">
              <span className="text-slate-600">Audit Log Mutability</span>
              <StatusText tone="ok" label="Append-Only Immutable" />
            </div>
            <div className="px-5 py-3.5 text-slate-500 flex items-start gap-2 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                MyMark Sales Agent AI does not connect to live lenders or collect banking credentials.
              </span>
            </div>
          </div>
        </Panel>
      </div>

      {/* Audit Information */}
      <Panel>
        <SectionHeader
          title="Operational Audit Log"
          description="Chronological record of configuration updates, live sessions, handoffs, and evaluation runs."
        />
        {auditLogs.length === 0 ? (
          <EmptyState
            title="No audit events recorded"
            description="Operational actions will be recorded automatically in this immutable log."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 text-xs">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(log.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                      {log.actorEmail}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
