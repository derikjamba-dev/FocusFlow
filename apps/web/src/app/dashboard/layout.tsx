'use client';
import { Sidebar } from '../../components/layouts/Sidebar';
import { TimerEngine } from '../../components/features/timer/TimerEngine';
import { AuthGate } from '../../components/auth/AuthGate';
import { useAppStore } from '../../store/app-store';
import { useTranslation } from '../../lib/i18n';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { sidebarOpen, setSidebarOpen } = useAppStore();
  const { t } = useTranslation();

  return (
    <AuthGate>
    <div className="flex h-[100dvh] bg-bg overflow-hidden">
      <TimerEngine />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-bg"
      >
        {t('common.cancel') === 'Cancelar' ? 'Saltar para o conteúdo' : 'Skip to content'}
      </a>
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="lg:hidden flex items-center gap-3 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] border-b border-border bg-surface">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-muted hover:text-text transition-colors">
            <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>
          <span className="font-serif font-bold text-text">FocusFlow</span>
        </div>
        <main id="main-content" className="flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {children}
        </main>
      </div>
    </div>
    </AuthGate>
  );
}
