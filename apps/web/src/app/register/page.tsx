'use client';
import { useState } from 'react';
import Link from 'next/link';
import { authApi } from '../../lib/api/auth';
import { authErrorMessage } from '../../lib/auth/errors';
import { useAuthStore } from '../../store/auth-store';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export default function RegisterPage() {
  const setAuth = useAuthStore((state) => state.setAuth);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const result = await authApi.register({
        name: name.trim() || undefined,
        email,
        password,
        accessCode: accessCode.trim(),
      });
      setAuth(result);
      window.location.assign('/dashboard');
    } catch (err) {
      setError(authErrorMessage(err, 'Could not create the account'));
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
          <h1 className="font-serif text-2xl font-bold text-text">Create your account</h1>
          <p className="mt-1 text-sm text-muted">
            Invite-only for now. Ask the workspace owner for a code.
          </p>
        </div>

        <form
          onSubmit={submit}
          className="rounded-xl border border-border bg-surface p-5 shadow-xl"
        >
          <div className="space-y-4">
            <Input
              label="Name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your name (optional)"
            />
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
              autoComplete="new-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
            />
            <Input
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="Repeat the password"
            />
            <Input
              label="Access code"
              type="password"
              required
              value={accessCode}
              onChange={(event) => setAccessCode(event.target.value)}
              helper="First account: bootstrap token. Afterwards: the invite code."
            />
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-lg border border-red/30 bg-red/10 px-3 py-2 text-xs text-red">
              {error}
            </p>
          )}

          <Button type="submit" variant="primary" loading={loading} className="mt-5 w-full justify-center">
            Create account
          </Button>

          <p className="mt-4 text-center text-xs text-muted">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-accent hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
