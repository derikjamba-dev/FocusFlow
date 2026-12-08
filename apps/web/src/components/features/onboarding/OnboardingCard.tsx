'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '../../../store/app-store';
import { useCreateTask } from '../../../lib/hooks/use-tasks';
import { Button } from '../../ui/Button';

const SAMPLE_TASKS = [
  { title: 'Plan tomorrow in 10 minutes', priority: 'MEDIUM' as const, tags: ['planning'] },
  { title: 'Deep work: most important task', priority: 'HIGH' as const, tags: ['deep-work'] },
  { title: 'Review the week and pick one win', priority: 'LOW' as const, tags: ['review'] },
];

export function OnboardingCard() {
  const hasOnboarded = useAppStore((state) => state.hasOnboarded);
  const completeOnboarding = useAppStore((state) => state.completeOnboarding);
  const [mounted, setMounted] = useState(false);
  const [added, setAdded] = useState(false);
  const createTask = useCreateTask();

  useEffect(() => setMounted(true), []);

  if (!mounted || hasOnboarded) return null;

  const addSamples = async () => {
    for (const task of SAMPLE_TASKS) {
      await createTask.mutateAsync(task);
    }
    setAdded(true);
  };

  return (
    <section className="mb-6 rounded-xl border border-accent/25 bg-accent/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-lg font-bold text-text">Welcome to FocusFlow</h2>
          <p className="mt-1 text-sm text-muted">
            Three small steps to get your first focused session going.
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={completeOnboarding}>
          Dismiss
        </Button>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        <li className="rounded-lg border border-border bg-card/60 p-3">
          <p className="text-xs font-semibold text-text">1. Add a task</p>
          <p className="mt-1 text-[11px] text-muted">
            Pick the one thing that matters today.
          </p>
          <Link href="/dashboard/tasks" className="mt-2 inline-block text-[11px] font-medium text-accent hover:underline">
            Go to tasks →
          </Link>
        </li>
        <li className="rounded-lg border border-border bg-card/60 p-3">
          <p className="text-xs font-semibold text-text">2. Start the timer</p>
          <p className="mt-1 text-[11px] text-muted">
            Choose a duration and focus on one task.
          </p>
          <Link href="/dashboard" className="mt-2 inline-block text-[11px] font-medium text-accent hover:underline">
            Open the timer →
          </Link>
        </li>
        <li className="rounded-lg border border-border bg-card/60 p-3">
          <p className="text-xs font-semibold text-text">3. Review your progress</p>
          <p className="mt-1 text-[11px] text-muted">
            Sessions and stats update automatically.
          </p>
          <Link href="/dashboard/analytics" className="mt-2 inline-block text-[11px] font-medium text-accent hover:underline">
            See analytics →
          </Link>
        </li>
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={addSamples} loading={createTask.isPending} disabled={added}>
          {added ? 'Sample tasks added' : 'Add sample tasks'}
        </Button>
        <button
          type="button"
          onClick={completeOnboarding}
          className="text-[11px] text-muted hover:text-text"
        >
          I know my way around — hide this
        </button>
      </div>
    </section>
  );
}
