'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { authApi } from '../../lib/api/auth';
import { authErrorMessage } from '../../lib/auth/errors';
import { useAuthStore } from '../../store/auth-store';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export default function LoginPage() {
  const setAuth = useAuthStore((state) => state.setAuth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('expired')) {
      setNotice('Your session expired. Sign in again to continue.');
    }
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await authApi.login({ email, password });
      setAuth(result);
      // Full navigation resets the query client/persister for this account.
      window.location.assign('/dashboard');
    } catch (err) {
      setError(authErrorMessage(err, 'Could not sign in'));
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-2xl text-accent">
            ⚡
          </div>
          <h1 className="font-serif text-2xl font-bold text-text">Welcome back</h1>
          <p className="mt-1 text-sm text-muted">Sign in to your FocusFlow workspace.</p>
        </div>

        <form
          onSubmit={submit}
          className="rounded-xl border border-border bg-surface p-5 shadow-xl"
        >
          {notice && (
            <p role="status" className="mb-4 rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-xs text-amber">
              {notice}
            </p>
          )}

          <div className="space-y-4">
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-xs text-red">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" loading={loading} className="mt-5 w-full justify-center">
            Sign in
          </Button>

          <p className="mt-4 text-center text-xs text-muted">
            No account yet?{' '}
            <Link href="/register" className="font-semibold text-accent hover:underline">
              Create one
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
