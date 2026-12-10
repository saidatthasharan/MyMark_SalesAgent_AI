import React, { useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { verifyGeminiApi } from '../lib/apiClient';
import { firebaseProjectInfo } from '../lib/firebase';
import { SupportedModel } from '../types/domain';
import {
  Banner,
  Button,
  INPUT_CLASS,
  InputLabel,
  Panel,
  SectionHeader,
  StatusText,
} from '../components/ui/Primitives';

const PLANNED_ECOSYSTEM_INTEGRATIONS = [
  {
    name: 'MyMark ERP',
    domain: 'Enterprise Resource Planning',
    scope: 'Planned synchronization of qualified commercial accounts, customer master IDs, and billing readiness workflows.',
  },
  {
    name: 'MyMark RevOps',
    domain: 'Revenue Operations',
    scope: 'Planned pipeline attribution, stage progression sync, and conversion forecasting across sales territories.',
  },
  {
    name: 'MyMark ProcureIQ',
    domain: 'Procurement Intelligence',
    scope: 'Planned vendor onboarding signals and commercial procurement qualification handoffs.',
  },
  {
    name: 'MyMark SalesOps IQ',
    domain: 'Core SalesOps Suite Bus',
    scope: 'Parent product family event bus planned for cross-module workspace SSO, routing queues, and SLA escalation.',
  },
];

export function IntegrationsPage() {
  const {
    agentConfig,
    persistAgentConfig,
    health,
    firestoreState,
    persistenceMode,
    refreshHealth,
  } = useWorkspace();

  const [selectedModel, setSelectedModel] = useState<SupportedModel>(agentConfig.modelName);
  const [testing, setTesting] = useState(false);
  const [savingModel, setSavingModel] = useState(false);
  const [probeResult, setProbeResult] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleTestGemini = async () => {
    setTesting(true);
    setProbeResult(null);
    try {
      const res = await verifyGeminiApi(selectedModel);
      setProbeResult({
        tone: 'success',
        message: `Live Gemini verification passed for ${res.model}: ${res.message}`,
      });
      await refreshHealth();
    } catch (err) {
      setProbeResult({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to reach Gemini API. Verify GEMINI_API_KEY in Settings > Secrets.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleApplyModel = async () => {
    setSavingModel(true);
    setProbeResult(null);
    try {
      await persistAgentConfig({ ...agentConfig, modelName: selectedModel });
      setProbeResult({
        tone: 'success',
        message: `Active runtime model updated to ${selectedModel}.`,
      });
    } catch (err) {
      setProbeResult({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Unable to save model selection.',
      });
    } finally {
      setSavingModel(false);
    }
  };

  return (
    <div className="space-y-6">
      {probeResult && (
        <Banner
          tone={probeResult.tone}
          message={probeResult.message}
          action={
            <Button variant="ghost" size="sm" onClick={() => setProbeResult(null)}>
              Dismiss
            </Button>
          }
        />
      )}

      {/* Active Runtime Integrations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel>
          <SectionHeader
            title="Gemini AI Model Runtime"
            description="Server-side @google/genai integration. Credentials remain strictly on the server via GEMINI_API_KEY."
            action={
              <StatusText
                tone={health?.geminiConfigured ? 'ok' : 'warn'}
                label={health?.geminiConfigured ? 'Key Configured' : 'Key Missing'}
              />
            }
          />
          <div className="p-5 space-y-4">
            <div>
              <InputLabel htmlFor="int-model">Active Gemini Model</InputLabel>
              <select
                id="int-model"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value as SupportedModel)}
                className={INPUT_CLASS}
              >
                <option value="gemini-4-hydrogen">gemini-4-hydrogen (Default)</option>
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast / Lightweight)</option>
              </select>
            </div>

            <div className="text-xs text-slate-600 space-y-1.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span>Execution Boundary</span>
                <span className="font-mono text-slate-900">Server-side (/api/agent/*)</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Secret Storage</span>
                <span className="font-mono text-slate-900">process.env.GEMINI_API_KEY</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Retry & Rate Policy</span>
                <span className="font-mono text-slate-900">Bounded (2 retries, 60 req/min)</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button variant="primary" size="sm" loading={testing} onClick={() => void handleTestGemini()}>
                <Activity className="w-3.5 h-3.5" />
                Verify Live Connectivity
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={savingModel}
                disabled={selectedModel === agentConfig.modelName}
                onClick={() => void handleApplyModel()}
              >
                Save Model Choice
              </Button>
            </div>
          </div>
        </Panel>

        <Panel>
          <SectionHeader
            title="Cloud Firestore & Authentication"
            description="Operational database for leads, transcripts, agent configurations, evaluation runs, and audit logs."
            action={
              <StatusText
                tone={firestoreState === 'connected' ? 'ok' : firestoreState === 'offline' ? 'error' : 'neutral'}
                label={firestoreState === 'connected' ? 'Reachable' : firestoreState === 'offline' ? 'Offline' : 'Checking'}
              />
            }
          />
          <div className="p-5 space-y-4">
            <div className="text-xs text-slate-600 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span>Firebase Project ID</span>
                <span className="font-mono text-slate-900 truncate">{firebaseProjectInfo.projectId}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>Firestore Database ID</span>
                <span className="font-mono text-slate-900 truncate">{firebaseProjectInfo.databaseId}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>Active Persistence Mode</span>
                <span className="font-medium text-slate-900">
                  {persistenceMode === 'firestore'
                    ? 'Authenticated Cloud Sync'
                    : 'Local Session Preview'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span>Access Control</span>
                <span className="text-slate-900">Owner-isolated Firestore Rules</span>
              </div>
            </div>

            <div className="pt-2">
              <Button variant="secondary" size="sm" onClick={() => void refreshHealth()}>
                <RefreshCw className="w-3.5 h-3.5" />
                Recheck Health
              </Button>
            </div>
          </div>
        </Panel>
      </div>

      {/* MyMark Multilingual Intelligence (MMI) Layer */}
      <Panel>
        <SectionHeader
          title="MyMark Multilingual Intelligence (MMI)"
          description="Reusable language intelligence layer powering automatic script detection, code-mixed responses, and language-independent lead extraction."
          action={<StatusText tone="ok" label="Active (Text-First MVP)" />}
        />
        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-slate-900">Primary Languages (6)</p>
            <p className="text-slate-600 leading-relaxed">
              English · Hindi (हिन्दी) · Telugu (తెలుగు) · Tamil (தமிழ்) · Kannada (ಕನ್ನಡ) · Malayalam (മലയാളം)
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-slate-900">Code-Mixed Styles (5)</p>
            <p className="text-slate-600 leading-relaxed">
              Hinglish · Tenglish · Tanglish · Kanglish · Manglish (native scripts, Romanised text, mid-conversation switching)
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-slate-900">Voice & Speech Architecture</p>
            <p className="text-slate-600 leading-relaxed">
              Text-first MVP. Backend MMI envelope is voice-ready (<span className="font-mono">voice_transcript</span> modality); live microphone speech recognition is planned for a subsequent release.
            </p>
          </div>
        </div>
      </Panel>

      {/* Planned Future Ecosystem Connections — Explicitly Non-Operational */}
      <Panel>
        <SectionHeader
          title="MyMark Ecosystem Roadmap Integrations"
          description="Future platform connections planned within the MyMark enterprise suite. None of these connectors are active or connected in this release."
        />
        <div className="divide-y divide-slate-200/80">
          {PLANNED_ECOSYSTEM_INTEGRATIONS.map((item) => (
            <div
              key={item.name}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900">
                  {item.name}{' '}
                  <span className="text-xs font-normal text-slate-500">· {item.domain}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{item.scope}</p>
              </div>
              <div className="shrink-0">
                <StatusText tone="neutral" label="Planned — Not Connected" />
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
