'use client';
import { useEffect } from 'react';
import { useAppStore } from '../store/app-store';

/**
 * Applies the persisted theme to <html> and keeps "system" in sync with the
 * OS setting. Mounted once in the root providers.
 */
export function ThemeSync() {
  const theme = useAppStore((state) => state.theme);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: light)');

    const apply = () => {
      const resolved = theme === 'system' ? (media.matches ? 'light' : 'dark') : theme;
      root.dataset.theme = resolved;
      root.style.colorScheme = resolved;
      root.style.backgroundColor = `rgb(var(--color-bg))`;
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  return null;
}
