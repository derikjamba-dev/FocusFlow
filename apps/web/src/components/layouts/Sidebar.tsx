'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppStore } from '../../store/app-store';
import { cn } from '../../lib/utils';
import { LayoutDashboardIcon, ListTodoIcon, TimerIcon, BarChartIcon, ZapIcon, SettingsIcon, ClockIcon } from '../ui/Icons';
import { TimerMiniPlayer } from '../features/timer/TimerMiniPlayer';
import { useTranslation } from '../../lib/i18n';

const NAV = [
  { href: '/dashboard',            key: 'nav.dashboard',  icon: LayoutDashboardIcon },
  { href: '/dashboard/tasks',      key: 'nav.tasks',      icon: ListTodoIcon },
  { href: '/dashboard/agenda',     key: 'nav.agenda',     icon: ClockIcon },
  { href: '/dashboard/sessions',   key: 'nav.sessions',   icon: TimerIcon },
  { href: '/dashboard/analytics',  key: 'nav.analytics',  icon: BarChartIcon },
  { href: '/dashboard/settings',   key: 'nav.settings',   icon: SettingsIcon },
];

export function Sidebar() {
  const pathname = usePathname();
  const { sidebarOpen, setSidebarOpen } = useAppStore();
  const { t } = useTranslation();

  return (
    <>
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={cn(
        'fixed lg:static inset-y-0 left-0 z-30 flex flex-col',
        'w-[220px] bg-surface border-r border-border',
        'transition-transform duration-200',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      )}>
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-border">
          <div className="w-8 h-8 rounded-lg bg-accent/20 border border-accent/30 flex items-center justify-center text-accent">
            <ZapIcon className="w-4 h-4" />
          </div>
          <span className="font-serif font-bold text-base text-text">FocusFlow</span>
        </div>

        <TimerMiniPlayer />

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          <p className="text-[10px] font-medium text-muted uppercase tracking-widest px-3 py-2">{t('nav.menu')}</p>
          {NAV.map(({ href, key, icon: Icon }) => {
            const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
                  active
                    ? 'bg-accent/10 text-accent border border-accent/20'
                    : 'text-muted hover:text-text hover:bg-card border border-transparent',
                )}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {t(key)}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
