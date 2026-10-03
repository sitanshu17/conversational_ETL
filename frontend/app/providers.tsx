'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useHydratePersistedStores } from '@/hooks/use-hydration';
import { ThemeSync } from '@/hooks/use-theme';
import { ApiError } from '@/services/api-client';

let browserQueryClient: QueryClient | undefined;

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => !(error instanceof ApiError && error.status === 404) && failureCount < 2,
      },
    },
  });
}

function getQueryClient() {
  // Isolate server renders; reuse one client (and its cache) in the browser.
  if (typeof window === 'undefined') return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}

export function Providers({ children }: { children: ReactNode }) {
  useHydratePersistedStores();

  return (
    <QueryClientProvider client={getQueryClient()}>
      <TooltipProvider delayDuration={400} skipDelayDuration={200}>
        <ThemeSync />
        {children}
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
