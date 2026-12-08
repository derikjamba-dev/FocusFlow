'use client';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../../store/app-store';
import { useAuthStore } from '../../../store/auth-store';
import { authApi } from '../../../lib/api/auth';
import { authErrorMessage } from '../../../lib/auth/errors';
import { useTranslation } from '../../../lib/i18n';
import { statsApi } from '../../../lib/api/stats';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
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
  const user = useAuthStore((state) => state.user);
  const setAuth = useAuthStore((state) => state.setAuth);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setPasswordLoading(true);
    try {
      const result = await authApi.changePassword({
        currentPassword,
        newPassword,
      });
      setAuth(result);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password updated. Other devices were signed out.');
    } catch (error) {
      setPasswordError(authErrorMessage(error, 'Could not change the password'));
    } finally {
      setPasswordLoading(false);
    }
  };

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
        new Notification('FocusFlow', { body: 'Notifications are working.' });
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
          <h2 className="text-sm font-semibold text-text mb-1">Account</h2>
          <p className="mb-4 text-xs text-muted">Signed in as {user?.email}</p>

          <form onSubmit={changePassword} className="space-y-3">
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              helper="At least 8 characters. Other devices will need to sign in again."
            />
            <Input
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />

            {passwordError && (
              <p role="alert" className="rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-xs text-red">
                {passwordError}
              </p>
            )}
            {passwordSuccess && (
              <p role="status" className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-accent">
                {passwordSuccess}
              </p>
            )}

            <Button type="submit" size="sm" loading={passwordLoading}>
              Update password
            </Button>
          </form>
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
              Test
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
