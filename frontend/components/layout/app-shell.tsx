import type { ReactNode } from 'react';
import { ContextPanel } from './context-panel';
import { Sidebar } from './sidebar';
import { TopNav } from './top-nav';
import { WorkspaceEffects } from './workspace-effects';

/** Three-panel workspace: conversations · main workspace · context. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav />
        <main className="relative flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
      <ContextPanel />
      <WorkspaceEffects />
    </div>
  );
}
