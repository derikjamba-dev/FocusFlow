'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../../store/auth-store';
import { useAppStore } from '../../../store/app-store';
import { authApi } from '../../../lib/api/auth';
import { authErrorMessage } from '../../../lib/auth/errors';
import { useTranslation } from '../../../lib/i18n';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';

export default function ProfilePage() {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const setAuth = useAuthStore((state) => state.setAuth);
  const clearAuth = useAuthStore((state) => state.clear);

  const [name, setName] = useState(user?.name ?? '');
  const [nameError, setNameError] = useState('');
  const [nameSuccess, setNameSuccess] = useState('');
  const [nameLoading, setNameLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  // Refresh account details from the API so this page is never stale after a
  // profile change made on another device.
  useEffect(() => {
    let active = true;
    void authApi
      .me()
      .then((freshUser) => {
        if (active) setUser(freshUser);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [setUser]);

  useEffect(() => {
    setName(user?.name ?? '');
  }, [user?.id, user?.name]);

  const saveName = async (event: React.FormEvent) => {
    event.preventDefault();
    setNameError('');
    setNameSuccess('');

    if (!name.trim()) {
      setNameError(t('profile.nameRequired'));
      return;
    }

    setNameLoading(true);
    try {
      const updated = await authApi.updateProfile({ name: name.trim() });
      setUser(updated);
      setNameSuccess(t('profile.nameUpdated'));
    } catch (error) {
      setNameError(authErrorMessage(error, t('profile.updateNameError')));
    } finally {
      setNameLoading(false);
    }
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 8) {
      setPasswordError(t('profile.passwordTooShort'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t('profile.passwordMismatch'));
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
      setPasswordSuccess(t('profile.passwordUpdated'));
    } catch (error) {
      setPasswordError(authErrorMessage(error, t('profile.changePasswordError')));
    } finally {
      setPasswordLoading(false);
    }
  };

  const signOut = () => {
    clearAuth();
    queryClient.clear();
    const app = useAppStore.getState();
    app.setActiveSession(null);
    app.setSelectedTask(null);
    app.clearTimer();
    window.location.assign('/login');
  };

  const displayName = user?.name?.trim() || user?.email?.split('@')[0] || '—';
  const initial = displayName.slice(0, 1).toUpperCase();
  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(locale === 'pt' ? 'pt-PT' : 'en-GB', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '—';

  return (
    <div className="p-5 lg:p-7 max-w-3xl mx-auto">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-text">{t('profile.title')}</h1>
          <p className="text-sm text-muted mt-0.5">{t('profile.subtitle')}</p>
        </div>
        <Link
          href="/dashboard/settings"
          className="text-xs font-semibold text-muted transition-colors hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 rounded"
        >
          {t('nav.settings')}
        </Link>
      </div>

      <div className="space-y-5">
        {/* Identity */}
        <section className="bg-card border border-border rounded-xl p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div
              aria-hidden
              className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl border border-accent/30 bg-accent/15 font-serif text-2xl font-bold text-accent"
            >
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-semibold text-text">{displayName}</h2>
                <span className="rounded-md border border-accent/20 bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                  {t('profile.signedIn')}
                </span>
              </div>
              <p className="truncate text-sm text-muted">{user?.email}</p>
              <p className="mt-1 text-[11px] text-muted">
                {t('profile.memberSince')} · <span className="font-mono">{memberSince}</span>
              </p>
            </div>
          </div>
        </section>

        {/* Account details */}
        <section className="bg-card border border-border rounded-xl p-5">
          <h2 className="mb-4 text-sm font-semibold text-text">{t('profile.accountDetails')}</h2>
          <form onSubmit={saveName} className="space-y-4">
            <Input
              label={t('profile.name')}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setNameError('');
                setNameSuccess('');
              }}
              placeholder="Your name"
              autoComplete="name"
              maxLength={80}
              error={nameError}
            />
            <Input
              label={t('profile.email')}
              value={user?.email ?? ''}
              readOnly
              disabled
              helper={t('profile.emailLocked')}
            />

            {nameSuccess && (
              <p
                role="status"
                className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-accent"
              >
                {nameSuccess}
              </p>
            )}

            <Button type="submit" size="sm" loading={nameLoading}>
              {t('profile.saveName')}
            </Button>
          </form>
        </section>

        {/* Password */}
        <section className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text">{t('profile.security')}</h2>
          <p className="mb-4 mt-1 text-xs text-muted">{t('profile.changePassword')}</p>

          <form onSubmit={changePassword} className="space-y-3">
            <Input
              label={t('profile.currentPassword')}
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
            <Input
              label={t('profile.newPassword')}
              type="password"
              autoComplete="new-password"
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              helper={t('profile.passwordHelper')}
            />
            <Input
              label={t('profile.confirmPassword')}
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />

            {passwordError && (
              <p
                role="alert"
                className="rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-xs text-red"
              >
                {passwordError}
              </p>
            )}
            {passwordSuccess && (
              <p
                role="status"
                className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-accent"
              >
                {passwordSuccess}
              </p>
            )}

            <Button type="submit" size="sm" loading={passwordLoading}>
              {t('profile.updatePassword')}
            </Button>
          </form>
        </section>

        {/* Session */}
        <section className="bg-card border border-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-text">{t('profile.session')}</h2>
          <p className="mb-4 mt-1 text-xs text-muted">{t('profile.sessionHint')}</p>
          <Button type="button" size="sm" variant="danger" onClick={signOut}>
            {t('profile.signOut')}
          </Button>
        </section>
      </div>
    </div>
  );
}
