import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckSquare,
  FileSearch,
  FlaskConical,
  Inbox,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Plug,
  Settings,
  X,
} from 'lucide-react';
import { useCi } from './context/CiContext';
import { CiModuleId } from './types/ci';
import { Banner, Button } from './components/ui/Primitives';
import { CiOverviewPage } from './pages/ci/CiOverviewPage';
import { CiInboxPage } from './pages/ci/CiInboxPage';
import { CiIntelligencePage } from './pages/ci/CiIntelligencePage';
import { CiActionsPage } from './pages/ci/CiActionsPage';
import { CiPulsePage } from './pages/ci/CiPulsePage';
import { CiPoliciesPage } from './pages/ci/CiPoliciesPage';
import { CiIntegrationsPage } from './pages/ci/CiIntegrationsPage';
import { CiEvaluationPage } from './pages/ci/CiEvaluationPage';
import { CiSettingsPage } from './pages/ci/CiSettingsPage';

const NAV_ITEMS: {
  id: CiModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Intelligence Overview', icon: LayoutDashboard },
  { id: 'inbox', label: 'Interaction Inbox', icon: Inbox },
  { id: 'intelligence', label: 'Interaction Intelligence', icon: FileSearch },
  { id: 'actions', label: 'Findings & Actions', icon: CheckSquare },
  { id: 'pulse', label: 'Customer Pulse', icon: Activity },
  { id: 'policies', label: 'Policy & Knowledge', icon: BookOpen },
  { id: 'integrations', label: 'CRM / ERP Integrations', icon: Plug },
  { id: 'evaluation', label: 'Evaluation & QA', icon: FlaskConical },
  { id: 'settings', label: 'Settings & Audit', icon: Settings },
];

export default function App() {
  const {
    authReady,
    user,
    sandboxPreviewMode,
    workspace,
    loading,
    error,
    notice,
    signIn,
    signOut,
    enterSandboxPreview,
    selectInteraction,
    clearFeedback,
  } = useCi();

  const [activeModule, setActiveModule] = useState<CiModuleId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleNavigate = (mod: CiModuleId, interactionId?: string) => {
    setActiveModule(mod);
    if (interactionId) {
      selectInteraction(interactionId);
    }
    setMobileNavOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            MyMark Conversation Intelligence
          </p>
          <p className="text-xs text-slate-500">Initializing post-interaction workspace...</p>
        </div>
      </div>
    );
  }

  // Enterprise Workspace Access Gate
  if (!user && !sandboxPreviewMode) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-7 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-blue-700">MyMark Enterprise Suite</p>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              MyMark Conversation Intelligence
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Enterprise post-interaction intelligence, multilingual evidence provenance,
              CRM/ERP correlation, approved policy evaluation, and governed workflow orchestration.
            </p>
          </div>

          {error && (
            <Banner
              tone="error"
              message={error}
              action={
                <Button variant="ghost" size="sm" onClick={clearFeedback}>
                  Dismiss
                </Button>
              }
            />
          )}

          <div className="space-y-3">
            <Button variant="primary" className="w-full" onClick={() => void signIn()}>
              <LogIn className="w-4 h-4" />
              Sign in with Google (Verified Tenant Access)
            </Button>
            <Button variant="secondary" className="w-full" onClick={enterSandboxPreview}>
              Enter Enterprise Sandbox Preview
            </Button>
          </div>

          <div className="pt-4 border-t border-slate-200/80 text-[11px] text-slate-500 leading-relaxed space-y-1.5">
            <p>
              <strong>Post-Interaction Architecture:</strong> MyMark processes completed customer
              interactions from external AI callers, telecallers, and contact centres—it does not
              operate as a live customer chatbot.
            </p>
            <p>
              <strong>Sandbox Isolation:</strong> Sandbox Preview is strictly scoped to{' '}
              <span className="font-mono">tenant_mymark_sandbox</span> with clearly labeled demo
              CRM/ERP records.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeModule) || NAV_ITEMS[0];
  const pendingApprovalCount = (workspace?.interactions || [])
    .flatMap((b) => b.actions)
    .filter((a) => a.approvalState === 'pending_approval').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200/90 sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-slate-200/80">
          <p className="text-[11px] font-medium text-blue-700">Post-Interaction Platform</p>
          <p className="text-sm font-bold text-slate-900 tracking-tight mt-0.5 leading-snug">
            MyMark Conversation Intelligence
          </p>
        </div>

        <nav
          aria-label="Workspace navigation"
          className="flex-1 px-3 py-4 space-y-1 overflow-y-auto"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeModule;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'actions' && pendingApprovalCount > 0 && (
                  <span
                    className={`font-mono text-[11px] ${
                      active ? 'text-amber-300' : 'text-amber-700 font-semibold'
                    }`}
                  >
                    {pendingApprovalCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/80 space-y-2.5">
          <div className="text-xs min-w-0">
            <p className="font-medium text-slate-900 truncate">
              {user?.displayName || 'Sandbox Preview Operator'}
            </p>
            <p className="text-[11px] text-slate-500 truncate font-mono">
              {workspace?.actor.tenantId || 'tenant_mymark_sandbox'}
            </p>
          </div>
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
                <p className="text-[11px] font-medium text-blue-700">Post-Interaction Platform</p>
                <p className="text-sm font-bold text-slate-900">
                  MyMark Conversation Intelligence
                </p>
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
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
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
                MyMark Conversation Intelligence
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="text-sm font-semibold text-slate-900 truncate">{activeNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeModule !== 'inbox' && (
              <Button variant="primary" size="sm" onClick={() => handleNavigate('inbox')}>
                Interaction Inbox
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {sandboxPreviewMode && !user && (
            <Banner
              tone="warn"
              title="Enterprise Sandbox Preview"
              message="Scoped strictly to tenant_mymark_sandbox with clearly labeled MyMark Sandbox CRM/ERP data. Sign in with Google for verified Firebase ID token authentication."
              action={
                <Button variant="secondary" size="sm" onClick={() => void signIn()}>
                  Sign in with Google
                </Button>
              }
            />
          )}

          {error && (
            <Banner
              tone="error"
              title="Operation Error"
              message={error}
              action={
                <Button variant="ghost" size="sm" onClick={clearFeedback}>
                  Dismiss
                </Button>
              }
            />
          )}

          {notice && (
            <Banner
              tone="success"
              title="Verified Update"
              message={notice}
              action={
                <Button variant="ghost" size="sm" onClick={clearFeedback}>
                  Dismiss
                </Button>
              }
            />
          )}

          {loading && !workspace && (
            <div className="text-xs text-slate-500">
              Loading tenant post-interaction intelligence workspace...
            </div>
          )}

          {activeModule === 'overview' && <CiOverviewPage onNavigate={handleNavigate} />}
          {activeModule === 'inbox' && <CiInboxPage onNavigate={handleNavigate} />}
          {activeModule === 'intelligence' && <CiIntelligencePage onNavigate={handleNavigate} />}
          {activeModule === 'actions' && <CiActionsPage />}
          {activeModule === 'pulse' && <CiPulsePage />}
          {activeModule === 'policies' && <CiPoliciesPage />}
          {activeModule === 'integrations' && <CiIntegrationsPage />}
          {activeModule === 'evaluation' && <CiEvaluationPage />}
          {activeModule === 'settings' && <CiSettingsPage />}
        </main>
      </div>
    </div>
  );
}
