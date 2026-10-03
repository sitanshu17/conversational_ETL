'use client';

import { Toaster as Sonner } from 'sonner';
import { useResolvedTheme } from '@/hooks/use-theme';

export function Toaster() {
  const theme = useResolvedTheme();
  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast: '!rounded-xl !border-border !bg-popover !text-popover-foreground !shadow-lg',
          description: '!text-muted-foreground',
        },
      }}
    />
  );
}
