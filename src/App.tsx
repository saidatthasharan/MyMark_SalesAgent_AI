import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  AudioLines,
  BrainCircuit,
  BookOpen,
  Sparkles,
  ClipboardCheck,
  FileSearch,
  FlaskConical,
  HelpCircle,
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
import { Banner, Button, PageSkeleton } from './components/ui/Primitives';
import { OnboardingGuideModal } from './components/ui/OnboardingGuideModal';
import { getRoleDisplayName, isConversationNeedingReview } from './lib/businessLabels';

// Lazy-load each module so initial page load stays fast and bundle chunks split cleanly
const CiOverviewPage = lazy(() =>
  import('./pages/ci/CiOverviewPage').then((m) => ({ default: m.CiOverviewPage }))
);
const CiInboxPage = lazy(() =>
  import('./pages/ci/CiInboxPage').then((m) => ({ default: m.CiInboxPage }))
);
const CiIntelligencePage = lazy(() =>
  import('./pages/ci/CiIntelligencePage').then((m) => ({ default: m.CiIntelligencePage }))
);
const CiActionsPage = lazy(() =>
  import('./pages/ci/CiActionsPage').then((m) => ({ default: m.CiActionsPage }))
);
const CiPulsePage = lazy(() =>
  import('./pages/ci/CiPulsePage').then((m) => ({ default: m.CiPulsePage }))
);
const CiPoliciesPage = lazy(() =>
  import('./pages/ci/CiPoliciesPage').then((m) => ({ default: m.CiPoliciesPage }))
);
const CiIntegrationsPage = lazy(() =>
  import('./pages/ci/CiIntegrationsPage').then((m) => ({ default: m.CiIntegrationsPage }))
);
const CiEvaluationPage = lazy(() =>
  import('./pages/ci/CiEvaluationPage').then((m) => ({ default: m.CiEvaluationPage }))
);
const CiSettingsPage = lazy(() =>
  import('./pages/ci/CiSettingsPage').then((m) => ({ default: m.CiSettingsPage }))
);

const ONBOARDING_STORAGE_KEY = 'mymark_ci_onboarding_seen_v1';

const NAV_ITEMS: {
  key: CiModuleKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'inbox', label: 'Customer Conversations', icon: Inbox },
  { key: 'intelligence', label: 'Conversation Insights', icon: FileSearch },
  { key: 'actions', label: 'Recommended Actions', icon: ClipboardCheck },
  { key: 'pulse', label: 'Customer Feedback Trends', icon: Activity },
  { key: 'policies', label: 'Business Rules & Guidelines', icon: BookOpen },
  { key: 'integrations', label: 'Connected Business Systems', icon: Link2 },
  { key: 'evaluation', label: 'Quality & Accuracy', icon: FlaskConical },
  { key: 'settings', label: 'Organisation Settings', icon: Settings },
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
  const [guideOpen, setGuideOpen] = useState(false);

  const isAuthenticated = Boolean(firebaseUser || sandboxPreviewActive);

  useEffect(() => {
    if (!isAuthenticated || !workspace) return;
    try {
      const seen = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
      if (!seen) {
        setGuideOpen(true);
      }
    } catch {
      // Ignore storage access restrictions in private iframes
    }
  }, [isAuthenticated, workspace]);

  const dismissGuide = () => {
    setGuideOpen(false);
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // Ignore storage write errors
    }
  };

  const { pendingApprovalCount, reviewRequiredCount } = useMemo(() => {
    const actions = workspace?.actions ?? [];
    const interactions = workspace?.interactions ?? [];
    return {
      pendingApprovalCount: actions.filter((a) => a.status === 'proposed' && a.requiresApproval)
        .length,
      reviewRequiredCount: interactions.filter((i) => isConversationNeedingReview(i)).length,
    };
  }, [workspace]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">MyMark Conversation Intelligence</p>
          <p className="text-xs text-slate-500">Checking your workspace session...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated Entry Gate (Firebase Auth + Explicit Sandbox Preview)
  if (!isAuthenticated) {
    return (
      <div className="mm-entry min-h-screen">
        <div className="mm-entry-glow mm-entry-glow-one" aria-hidden="true" />
        <div className="mm-entry-glow mm-entry-glow-two" aria-hidden="true" />
        <header className="mm-entry-nav">
          <a className="mm-brand" href="#" aria-label="MyMark home">
            <span className="mm-brand-mark"><AudioLines className="w-5 h-5" /></span>
            <span className="mm-brand-word">MyMark<span className="mm-brand-dot">.</span></span>
          </a>
          <div className="mm-entry-nav-note"><span className="mm-live-dot" /> AI-powered customer intelligence</div>
        </header>

        <main className="mm-entry-main">
          <section className="mm-entry-copy">
            <div className="mm-eyebrow"><Sparkles className="w-3.5 h-3.5" /> CONVERSATION INTELLIGENCE</div>
            <h1>Every conversation.<br /><span>More intelligent.</span></h1>
            <p className="mm-entry-lede">
              Turn customer calls, meetings and messages into the clarity your team needs to move forward—with evidence behind every insight.
            </p>
            <div className="mm-entry-benefits">
              <div><span className="mm-benefit-icon"><BrainCircuit className="w-4 h-4" /></span><span><strong>Understand the signal.</strong><small>Surface sentiment, risks, commitments and customer intent.</small></span></div>
              <div><span className="mm-benefit-icon"><ShieldCheck className="w-4 h-4" /></span><span><strong>Trust the evidence.</strong><small>Trace insights back to the conversation—not just a score.</small></span></div>
              <div><span className="mm-benefit-icon"><ArrowRight className="w-4 h-4" /></span><span><strong>Make the next move.</strong><small>Turn insight into structured follow-ups for your team.</small></span></div>
            </div>
            <div className="mm-entry-proof"><span className="mm-proof-line" /> Built for teams that care about customer outcomes</div>
          </section>

          <section className="mm-auth-card" aria-label="Sign in to MyMark">
            <div className="mm-auth-card-top">
              <div className="mm-auth-icon"><AudioLines className="w-6 h-6" /></div>
              <span className="mm-auth-kicker">YOUR INTELLIGENCE WORKSPACE</span>
              <h2>Welcome to MyMark</h2>
              <p>Sign in to your workspace or explore the sandbox.</p>
            </div>
            {error && <Banner tone="error" title="Sign-in issue" message={error} />}
            <div className="mm-auth-actions">
              <Button variant="primary" size="md" className="mm-auth-primary w-full" onClick={() => void signInWithGoogle()}>
                <ShieldCheck className="w-4 h-4" /> Continue with Google <ArrowRight className="w-4 h-4 ml-auto" />
              </Button>
              <Button variant="secondary" size="md" className="mm-auth-secondary w-full" onClick={enterSandboxPreview}>
                Explore Sandbox Preview
              </Button>
            </div>
            <div className="mm-auth-divider"><span>SAFE TO EXPLORE</span></div>
            <div className="mm-auth-assurance"><ShieldCheck className="w-4 h-4" /><span>Sandbox uses an isolated practice workspace. No live customer records are affected.</span></div>
            <div className="mm-auth-foot">By continuing, you’ll enter the MyMark Conversation Intelligence experience.</div>
          </section>
        </main>

        <footer className="mm-entry-footer"><span>© MyMark Business Suite</span><span>Intelligence with accountability.</span></footer>
      </div>
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.key === activeModule) ?? NAV_ITEMS[0];

  const renderPage = () => {
    if (loading && !workspace) {
      return <PageSkeleton />;
    }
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
      <aside className="mm-sidebar hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0F172A] text-slate-100 border-r border-slate-800 sticky top-0 h-screen">
        <div className="mm-sidebar-brand px-5 py-5 border-b border-slate-800/90">
          <div className="mm-sidebar-logo"><AudioLines className="w-4 h-4" /><span>MyMark<span className="mm-brand-dot">.</span></span></div>
          <p className="text-[11px] font-medium text-blue-400 tracking-wide mt-3">WORKSPACE</p>
          <p className="text-sm font-bold text-white tracking-tight mt-0.5 leading-snug">
            Conversation Intelligence
          </p>
          <p className="text-[11px] text-slate-400 mt-1 truncate">
            {workspace?.tenantConfig.industryDomain || 'Customer Conversation Workspace'}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.key;
            const count =
              item.key === 'actions'
                ? pendingApprovalCount
                : item.key === 'inbox'
                  ? reviewRequiredCount
                  : 0;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveModule(item.key)}
                className={`mm-nav-item w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {count > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums shrink-0 ${
                      item.key === 'actions' ? 'text-amber-300' : 'text-slate-300'
                    }`}
                  >
                    {count}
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
              {getRoleDisplayName(workspace?.principal.role ?? 'tenant_admin')} ·{' '}
              {workspace?.principal.authMode === 'sandbox_preview' ? 'Sandbox' : 'Signed in'}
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
              <div>
                <p className="text-[10px] font-medium text-blue-400">MyMark</p>
                <span className="text-sm font-bold text-white">Conversation Intelligence</span>
              </div>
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
        <header className="mm-topbar sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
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
                  {workspace?.tenantConfig.organizationName || 'MyMark Workspace'}
                </span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-900 font-semibold truncate">{currentNav.label}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button variant="ghost" size="sm" onClick={() => setGuideOpen(true)}>
              <HelpCircle className="w-3.5 h-3.5" />
              Quick Guide
            </Button>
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

        <main className="mm-content flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto space-y-5">
          {error && (
            <Banner
              tone="error"
              title="Something needs attention"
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
              title="Done"
              message={notice}
              action={
                <Button variant="ghost" size="sm" onClick={clearMessages}>
                  Dismiss
                </Button>
              }
            />
          )}

          <Suspense fallback={<PageSkeleton />}>{renderPage()}</Suspense>
        </main>
      </div>

      <OnboardingGuideModal open={guideOpen} onClose={dismissGuide} onFinish={dismissGuide} />
    </div>
  );
}
