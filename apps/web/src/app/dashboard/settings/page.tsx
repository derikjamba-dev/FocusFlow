'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '../../../store/app-store';
import { useTranslation } from '../../../lib/i18n';
import { statsApi } from '../../../lib/api/stats';
import { Button } from '../../../components/ui/Button';
import { cn } from '../../../lib/utils';

const DURATIONS = [15, 25, 50, 90];

export default function SettingsPage() {
  const {
    theme,
    setTheme,
    locale,
    setLocale,
    defaultDuration,
    setDefaultDuration,
    notificationsEnabled,
    setNotificationsEnabled,
  } = useAppStore();
  const { t } = useTranslation();
  const [permission, setPermission] = useState<string>('default');

  useEffect(() => {
    if (typeof Notification !== 'undefined') {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = async () => {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setPermission(result);
    setNotificationsEnabled(result === 'granted');
  };

  const sendTest = () => {
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification('FocusFlow', { body: t('settings.notifications.granted') });
      }
    } catch {
      // ignore
    }
  };

  const permissionMessage =
    permission === 'granted'
      ? t('settings.notifications.granted')
      : permission === 'denied'
        ? t('settings.notifications.blocked')
        : t('settings.notifications.default');

  return (
    <div className="p-5 lg:p-7 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="font-serif text-2xl font-bold text-text">{t('settings.title')}</h1>
        <p className="text-sm text-muted mt-0.5">{t('settings.subtitle')}</p>
      </div>

      <div className="space-y-5">
        {/* Appearance */}
        <section className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text mb-4">{t('settings.appearance')}</h2>
          <fieldset>
            <legend className="text-[11px] font-medium text-muted uppercase tracking-wider mb-2">
              {t('settings.theme')}
            </legend>
            <div className="flex flex-wrap gap-2">
              {(['dark', 'light', 'system'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={theme === option}
                  onClick={() => setTheme(option)}
                  className={cn(
                    'rounded-lg border px-4 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
                    theme === option
                      ? 'border-accent/30 bg-accent/10 text-accent'
                      : 'border-border text-muted hover:border-border2 hover:text-text',
                  )}
                >
                  {t(`settings.theme.${option}`)}
                </button>
              ))}
            </div>
          </fieldset>
        </section>

        {/* Account */}
        <section className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text mb-1">{t('settings.account')}</h2>
          <p className="mb-4 text-xs text-muted">{t('settings.accountHint')}</p>
          <Link
            href="/dashboard/profile"
            className="inline-flex items-center justify-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-text transition-colors hover:border-border2 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            {t('settings.openProfile')}
          </Link>
        </section>

        {/* Language */}
        <section className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text mb-4">{t('settings.language')}</h2>
          <div className="flex flex-wrap gap-2">
            {(['en', 'pt'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={locale === option}
                onClick={() => setLocale(option)}
                className={cn(
                  'rounded-lg border px-4 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
                  locale === option
                    ? 'border-accent/30 bg-accent/10 text-accent'
                    : 'border-border text-muted hover:border-border2 hover:text-text',
                )}
              >
                {t(`settings.language.${option}`)}
              </button>
            ))}
          </div>
        </section>

        {/* Timer */}
        <section className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text mb-4">{t('settings.timer')}</h2>
          <fieldset>
            <legend className="text-[11px] font-medium text-muted uppercase tracking-wider mb-2">
              {t('settings.defaultDuration')}
            </legend>
            <div className="flex flex-wrap gap-2">
              {DURATIONS.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={defaultDuration === minutes * 60}
                  onClick={() => setDefaultDuration(minutes * 60)}
                  className={cn(
                    'rounded-lg border px-4 py-2 text-xs font-mono font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
                    defaultDuration === minutes * 60
                      ? 'border-accent/30 bg-accent/10 text-accent'
                      : 'border-border text-muted hover:border-border2 hover:text-text',
                  )}
                >
                  {minutes} {t('settings.minutes')}
                </button>
              ))}
            </div>
          </fieldset>
        </section>

        {/* Notifications */}
        <section className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text mb-4">{t('settings.notifications')}</h2>
          <label className="flex items-center justify-between gap-4 text-sm text-text">
            <span>{t('settings.notifications.enable')}</span>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(event) => {
                setNotificationsEnabled(event.target.checked);
                if (event.target.checked && permission !== 'granted') {
                  requestPermission();
                }
              }}
              className="h-4 w-4 rounded border-border2 bg-card accent-accent"
            />
          </label>
          <p className="mt-2 text-[11px] text-muted">{permissionMessage}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={requestPermission} disabled={permission === 'denied'}>
              {t('settings.notifications.test')}
            </Button>
            <Button size="sm" variant="ghost" onClick={sendTest} disabled={permission !== 'granted'}>
              {t('settings.notifications.test')}
            </Button>
          </div>
        </section>

        {/* Data */}
        <section className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text mb-4">{t('settings.data')}</h2>
          <Button size="sm" onClick={() => window.open(statsApi.exportUrl(), '_blank')}>
            {t('settings.export')}
          </Button>
        </section>

        <p className="text-center text-[11px] text-muted">{t('settings.saved')}</p>
      </div>
    </div>
  );
}
