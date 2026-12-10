import React, { useState } from 'react';
import {
  BarChart3,
  FlaskConical,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Plug,
  Settings,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from './context/WorkspaceContext';
import { ModuleId } from './types/domain';
import { Banner, Button } from './components/ui/Primitives';
import { OverviewPage } from './pages/OverviewPage';
import { LiveAgentPage } from './pages/LiveAgentPage';
import { AgentConfigPage } from './pages/AgentConfigPage';
import { LeadsPage } from './pages/LeadsPage';
import { EvaluationLabPage } from './pages/EvaluationLabPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { SettingsPage } from './pages/SettingsPage';

const NAV_ITEMS: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live-agent', label: 'Live Agent', icon: MessageSquare },
  { id: 'agent-config', label: 'Agent Configuration', icon: Sliders },
  { id: 'leads', label: 'Leads & Conversations', icon: Users },
  { id: 'evaluation', label: 'Evaluation Lab', icon: FlaskConical },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const {
    authReady,
    user,
    profile,
    persistenceMode,
    enteredSessionPreview,
    loadingData,
    dataError,
    signIn,
    signOut,
    enterLocalPreview,
    clearError,
  } = useWorkspace();

  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleNavigate = (mod: ModuleId, conversationId?: string) => {
    setActiveModule(mod);
    if (conversationId) {
      setSelectedLeadId(conversationId);
    }
    setMobileNavOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">MyMark Sales Agent AI</p>
          <p className="text-xs text-slate-500">Initializing workspace...</p>
        </div>
      </div>
    );
  }

  // Enterprise Workspace Access Gate before sign-in
  if (!user && !enteredSessionPreview) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-7 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-blue-700">MyMark SalesOps IQ</p>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              MyMark Sales Agent AI
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Conversational sales automation, structured lead qualification, guardrail evaluation, and operational analytics.
            </p>
          </div>

          {dataError && (
            <Banner
              tone="error"
              message={dataError}
              action={
                <Button variant="ghost" size="sm" onClick={clearError}>
                  Dismiss
                </Button>
              }
            />
          )}

          <div className="space-y-3">
            <Button variant="primary" className="w-full" onClick={() => void signIn()}>
              <LogIn className="w-4 h-4" />
              Sign in with Google (Cloud Sync)
            </Button>
            <Button variant="secondary" className="w-full" onClick={enterLocalPreview}>
              Continue in Local Session Preview
            </Button>
          </div>

          <div className="pt-4 border-t border-slate-200/80 text-[11px] text-slate-500 leading-relaxed space-y-1">
            <p>
              <strong>Cloud Sync:</strong> Authenticates via Firebase Auth and stores leads, configurations, evaluations, and audit logs in owner-isolated Cloud Firestore.
            </p>
            <p>
              <strong>Personal Loan Disclosure:</strong> Initial flows are simulated demonstrations only—no live lender connection or credit decisions.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeModule) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200/90 sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-slate-200/80">
          <p className="text-[11px] font-medium text-blue-700">MyMark SalesOps IQ</p>
          <p className="text-sm font-bold text-slate-900 tracking-tight mt-0.5 whitespace-nowrap">
            MyMark Sales Agent AI
          </p>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeModule;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/80 space-y-2.5">
          <div className="text-xs min-w-0">
            <p className="font-medium text-slate-900 truncate">
              {profile?.displayName || user?.displayName || 'Workspace Operator'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {persistenceMode === 'firestore' ? user?.email : 'Session preview (unsaved)'}
            </p>
          </div>
          {user ? (
            <Button variant="secondary" size="sm" className="w-full" onClick={() => void signOut()}>
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </Button>
          ) : (
            <Button variant="primary" size="sm" className="w-full" onClick={() => void signIn()}>
              <LogIn className="w-3.5 h-3.5" />
              Sign in for Cloud Sync
            </Button>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-blue-700">MyMark SalesOps IQ</p>
                <p className="text-sm font-bold text-slate-900">MyMark Sales Agent AI</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeModule;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              {user ? (
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => void signOut()}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full"
                  onClick={() => void signIn()}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in with Google
                </Button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar (strictly compact for mobile <= 15% sticky budget) */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                MyMark Sales Agent AI
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="text-sm font-semibold text-slate-900 truncate">{activeNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeModule !== 'live-agent' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleNavigate('live-agent')}
              >
                Live Agent
              </Button>
            )}
          </div>
        </header>

        {/* Main Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {persistenceMode === 'session_local' && (
            <Banner
              tone="warn"
              title="Local Session Preview"
              message="Changes are stored in memory for this browser session only. Sign in with Google to persist records securely in Cloud Firestore."
              action={
                <Button variant="secondary" size="sm" onClick={() => void signIn()}>
                  Sign in with Google
                </Button>
              }
            />
          )}

          {dataError && (
            <Banner
              tone="error"
              title="Workspace Notice"
              message={dataError}
              action={
                <Button variant="ghost" size="sm" onClick={clearError}>
                  Dismiss
                </Button>
              }
            />
          )}

          {loadingData && (
            <div className="text-xs text-slate-500">Synchronizing workspace records...</div>
          )}

          {activeModule === 'overview' && <OverviewPage onNavigate={handleNavigate} />}
          {activeModule === 'live-agent' && <LiveAgentPage />}
          {activeModule === 'agent-config' && <AgentConfigPage />}
          {activeModule === 'leads' && (
            <LeadsPage
              initialConversationId={selectedLeadId}
              onClearInitial={() => setSelectedLeadId(null)}
            />
          )}
          {activeModule === 'evaluation' && <EvaluationLabPage />}
          {activeModule === 'analytics' && <AnalyticsPage />}
          {activeModule === 'integrations' && <IntegrationsPage />}
          {activeModule === 'settings' && <SettingsPage />}
        </main>
      </div>
    </div>
  );
}
