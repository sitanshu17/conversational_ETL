import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { parseUICookie, UI_COOKIE } from '@/lib/ui-cookie';
import { UIStoreProvider } from '@/store/ui-store';

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const initialUIState = parseUICookie(cookieStore.get(UI_COOKIE)?.value);

  return (
    <UIStoreProvider initialState={initialUIState}>
      <AppShell>{children}</AppShell>
    </UIStoreProvider>
  );
}
