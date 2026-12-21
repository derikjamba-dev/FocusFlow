'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '../../../store/app-store';
import { useCreateTask } from '../../../lib/hooks/use-tasks';
import { Button } from '../../ui/Button';
import { useTranslation } from '../../../lib/i18n';

export function OnboardingCard() {
  const hasOnboarded = useAppStore((state) => state.hasOnboarded);
  const completeOnboarding = useAppStore((state) => state.completeOnboarding);
  const [mounted, setMounted] = useState(false);
  const [added, setAdded] = useState(false);
  const createTask = useCreateTask();
  const { t } = useTranslation();

  const sampleTasks = [
    { title: t('onboarding.step1Desc'), priority: 'MEDIUM' as const, tags: ['planning'] },
    { title: t('onboarding.step2Desc'), priority: 'HIGH' as const, tags: ['deep-work'] },
    { title: t('onboarding.step3Desc'), priority: 'LOW' as const, tags: ['review'] },
  ];

  useEffect(() => setMounted(true), []);

  if (!mounted || hasOnboarded) return null;

  const addSamples = async () => {
    for (const task of sampleTasks) {
      await createTask.mutateAsync(task);
    }
    setAdded(true);
  };

  return (
    <section className="mb-6 rounded-xl border border-accent/25 bg-accent/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-lg font-bold text-text">{t('onboarding.welcome')}</h2>
          <p className="mt-1 text-sm text-muted">
            {t('onboarding.subtitle')}
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={completeOnboarding}>
          {t('onboarding.dismiss')}
        </Button>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        <li className="rounded-lg border border-border bg-card/60 p-3">
          <p className="text-xs font-semibold text-text">{t('onboarding.step1Title')}</p>
          <p className="mt-1 text-[11px] text-muted">
            {t('onboarding.step1Desc')}
          </p>
          <Link href="/dashboard/tasks" className="mt-2 inline-block text-[11px] font-medium text-accent hover:underline">
            {t('onboarding.step1Link')}
          </Link>
        </li>
        <li className="rounded-lg border border-border bg-card/60 p-3">
          <p className="text-xs font-semibold text-text">{t('onboarding.step2Title')}</p>
          <p className="mt-1 text-[11px] text-muted">
            {t('onboarding.step2Desc')}
          </p>
          <Link href="/dashboard" className="mt-2 inline-block text-[11px] font-medium text-accent hover:underline">
            {t('onboarding.step2Link')}
          </Link>
        </li>
        <li className="rounded-lg border border-border bg-card/60 p-3">
          <p className="text-xs font-semibold text-text">{t('onboarding.step3Title')}</p>
          <p className="mt-1 text-[11px] text-muted">
            {t('onboarding.step3Desc')}
          </p>
          <Link href="/dashboard/analytics" className="mt-2 inline-block text-[11px] font-medium text-accent hover:underline">
            {t('onboarding.step3Link')}
          </Link>
        </li>
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={addSamples} loading={createTask.isPending} disabled={added}>
          {added ? t('onboarding.samplesAdded') : t('onboarding.addSamples')}
        </Button>
        <button
          type="button"
          onClick={completeOnboarding}
          className="text-[11px] text-muted hover:text-text"
        >
          {t('onboarding.hide')}
        </button>
      </div>
    </section>
  );
}
