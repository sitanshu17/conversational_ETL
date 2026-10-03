'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { usePreferencesStore } from '@/store/preferences-store';
import { useHasHydrated } from './use-hydration';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function subscribeToSystemTheme(listener: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

export function useResolvedTheme(): 'light' | 'dark' {
  const theme = usePreferencesStore((state) => state.theme);
  const systemDark = useSyncExternalStore(
    subscribeToSystemTheme,
    () => window.matchMedia(DARK_QUERY).matches,
    () => false,
  );
  if (theme === 'system') return systemDark ? 'dark' : 'light';
  return theme;
}

/** Keeps the `dark` class in sync with preferences after the inline script's first paint. */
export function ThemeSync() {
  const hydrated = useHasHydrated(usePreferencesStore);
  const resolved = useResolvedTheme();

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.style.colorScheme = resolved;
  }, [hydrated, resolved]);

  return null;
}
