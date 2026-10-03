'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Menu, PanelLeftOpen, PanelRight, SquarePen } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { requestComposerFocus } from '@/lib/chat/events';
import { WORKSPACE_NAME } from '@/lib/config';
import { useUIStore } from '@/store/ui-store';
import { DatasetSelector } from './dataset-selector';
import { ModelSelector } from './model-selector';
import { NotificationsMenu } from './notifications-menu';
import { AvatarUserMenu } from './user-menu';

export function TopNav() {
  const router = useRouter();
  const sidebarOpen = useUIStore((state) => state.sidebarOpen);
  const setSidebarOpen = useUIStore((state) => state.setSidebarOpen);
  const setMobileNavOpen = useUIStore((state) => state.setMobileNavOpen);
  const toggleContextPanel = useUIStore((state) => state.toggleContextPanel);
  const contextPanelOpen = useUIStore((state) => state.contextPanelOpen);

  const newChat = () => {
    router.push('/');
    requestComposerFocus();
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-1 border-b border-border/70 bg-background/80 px-2 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 sm:px-3">
      <Button variant="subtle" size="icon-sm" className="md:hidden" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}>
        <Menu />
      </Button>

      <AnimatePresence initial={false}>
        {!sidebarOpen ? (
          <motion.div
            key="sidebar-controls"
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 'auto' }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ duration: 0.2 }}
            className="hidden items-center gap-0.5 overflow-hidden md:flex"
          >
            <SimpleTooltip label="Open sidebar" shortcut="⌘B">
              <Button variant="subtle" size="icon-sm" aria-label="Open sidebar" onClick={() => setSidebarOpen(true)}>
                <PanelLeftOpen />
              </Button>
            </SimpleTooltip>
            <SimpleTooltip label="New chat" shortcut="⌘⇧O">
              <Button variant="subtle" size="icon-sm" aria-label="New chat" onClick={newChat}>
                <SquarePen />
              </Button>
            </SimpleTooltip>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 items-center gap-1">
        <span className="hidden truncate px-2 text-sm font-semibold lg:inline">{WORKSPACE_NAME}</span>
        <span className="hidden text-border-strong lg:inline" aria-hidden>
          /
        </span>
        <DatasetSelector className="max-w-[46vw] sm:max-w-64" />
        <ModelSelector className="hidden sm:flex" />
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <NotificationsMenu />
        <SimpleTooltip label={contextPanelOpen ? 'Hide context panel' : 'Show context panel'} shortcut="⌘.">
          <Button variant="subtle" size="icon-sm" aria-label="Toggle context panel" onClick={toggleContextPanel} className="hidden md:inline-flex">
            <PanelRight />
          </Button>
        </SimpleTooltip>
        <div className="ml-1.5">
          <AvatarUserMenu />
        </div>
      </div>
    </header>
  );
}
