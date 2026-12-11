import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  ClipboardCheck,
  FileSearch,
  FlaskConical,
  Inbox,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { CiModuleKey, useCi } from './context/CiContext';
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

const NAV_ITEMS: { key: CiModuleKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'overview', label: 'Intelligence Overview', icon: LayoutDashboard },
  { key: 'inbox', label: 'Interaction Inbox', icon: Inbox },
  { key: 'intelligence', label: 'Interaction Intelligence', icon: FileSearch },
  { key: 'actions', label: 'Findings & Actions', icon: ClipboardCheck },
  { key: 'pulse', label: 'Customer Pulse', icon: Activity },
  { key: 'policies', label: 'Policy & Knowledge', icon: BookOpen },
  { key: 'integrations', label: 'CRM / ERP Integrations', icon: Link2 },
  { key: 'evaluation', label: 'Evaluation & QA', icon: FlaskConical },
  { key: 'settings', label: 'Settings & Audit', icon: Settings },
];

export default function App() {
  const {
    firebaseUser,
    authReady,
    sandboxPreviewActive,
    activeModule,
    setActiveModule,
    workspace,
    loading,
    error,
    notice,
    signInWithGoogle,
    enterSandboxPreview,
    signOut,
    refreshWorkspace,
    clearMessages,
  } = useCi();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">MyMark Conversation Intelligence</p>
          <p className="text-xs text-slate-500">Verifying authentication session...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated Entry Gate (Firebase Auth + Explicit Sandbox Preview)
  if (!firebaseUser && !sandboxPreviewActive) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-lg p-8 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-blue-700">MyMark Ecosystem</p>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                MyMark Conversation Intelligence
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Turn customer conversations into evidence-backed intelligence and actionable
                business outcomes.
              </p>
            </div>

            <div className="border-t border-slate-200/80 pt-5 space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <p className="font-semibold text-slate-900">Ecosystem Boundaries</p>
              <p>
                • Processes completed interactions (voice, meetings, email, chat, webhooks) with
                citation verification, policy governance, and multilingual understanding.
              </p>
              <p>
                • Integrates with <span className="font-medium text-slate-800">MyMark CRM</span>{' '}
                (account master data &amp; approved activity sync) and{' '}
                <span className="font-medium text-slate-800">MyMark ResolveIQ</span> (issue
                resolution lifecycle &amp; SLAs) without duplicating either platform.
              </p>
            </div>

            {error && <Banner tone="error" title="Authentication" message={error} />}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Button
                variant="primary"
                size="md"
                className="flex-1"
                onClick={() => void signInWithGoogle()}
              >
                <ShieldCheck className="w-4 h-4" />
                Sign in with Google (Firebase Auth)
              </Button>
              <Button
                variant="secondary"
                size="md"
                className="flex-1"
                onClick={enterSandboxPreview}
              >
                Enter Sandbox Preview
              </Button>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Sandbox Preview operates in an isolated in-memory workspace with clearly marked
              Sandbox CRM/ResolveIQ adapters and zero live external system mutations.
            </p>
          </div>
        </main>
      </div>
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.key === activeModule) ?? NAV_ITEMS[0];
  const pendingApprovalCount =
    workspace?.actions.filter((a) => a.status === 'proposed' && a.requiresApproval).length ?? 0;

  const renderPage = () => {
    switch (activeModule) {
      case 'overview':
        return <CiOverviewPage />;
      case 'inbox':
        return <CiInboxPage />;
      case 'intelligence':
        return <CiIntelligencePage />;
      case 'actions':
        return <CiActionsPage />;
      case 'pulse':
        return <CiPulsePage />;
      case 'policies':
        return <CiPoliciesPage />;
      case 'integrations':
        return <CiIntegrationsPage />;
      case 'evaluation':
        return <CiEvaluationPage />;
      case 'settings':
        return <CiSettingsPage />;
      default:
        return <CiOverviewPage />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0F172A] text-slate-100 border-r border-slate-800 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-800/90">
          <p className="text-sm font-bold text-white tracking-tight whitespace-nowrap">
            MyMark Conversation Intelligence
          </p>
          <p className="text-[11px] text-slate-400 mt-1 truncate">
            {workspace?.tenantConfig.industryDomain || 'Enterprise Intelligence Layer'}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveModule(item.key)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.key === 'actions' && pendingApprovalCount > 0 && (
                  <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                    {pendingApprovalCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-slate-800/90 space-y-2.5 text-xs">
          <div className="min-w-0">
            <p className="font-medium text-slate-200 truncate">
              {workspace?.principal.displayName || firebaseUser?.displayName || 'Workspace User'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {workspace?.principal.role.replace(/_/g, ' ') || 'tenant admin'} ·{' '}
              {workspace?.principal.authMode === 'sandbox_preview' ? 'Sandbox' : 'Firebase Auth'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-[#0F172A] text-slate-100 flex flex-col h-full">
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800">
              <span className="text-sm font-bold text-white">MyMark CI</span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium cursor-pointer ${
                      isActive ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-slate-400" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
                <span className="truncate">
                  {workspace?.tenantConfig.organizationName || 'MyMark Enterprise Workspace'}
                </span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-900 font-semibold truncate">{currentNav.label}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={() => void refreshWorkspace()}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto space-y-5">
          {error && (
            <Banner
              tone="error"
              title="Action Error"
              message={error}
              action={
                <Button variant="ghost" size="sm" onClick={clearMessages}>
                  Dismiss
                </Button>
              }
            />
          )}
          {notice && (
            <Banner
              tone="success"
              title="Update"
              message={notice}
              action={
                <Button variant="ghost" size="sm" onClick={clearMessages}>
                  Dismiss
                </Button>
              }
            />
          )}

          {renderPage()}
        </main>
      </div>
    </div>
  );
}
