'use client';

import { motion } from 'framer-motion';
import { Database, PanelLeftClose, Search, SquarePen, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { Kbd, Skeleton } from '@/components/ui/misc';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useHasHydrated } from '@/hooks/use-hydration';
import { requestComposerFocus } from '@/lib/chat/events';
import { groupByDate } from '@/lib/date-groups';
import { cn } from '@/lib/utils';
import { selectConversationList, useConversationStore } from '@/store/conversation-store';
import { useUIStore } from '@/store/ui-store';
import { ConversationItem } from './conversation-item';
import { SidebarUserMenu } from './user-menu';

export const SIDEBAR_WIDTH = 280;

export function Sidebar() {
  const open = useUIStore((state) => state.sidebarOpen);
  const mobileOpen = useUIStore((state) => state.mobileNavOpen);
  const setMobileOpen = useUIStore((state) => state.setMobileNavOpen);

  return (
    <>
      <motion.aside
        initial={false}
        animate={{ width: open ? SIDEBAR_WIDTH : 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 40, mass: 0.8 }}
        className={cn(
          'hidden h-full shrink-0 overflow-hidden border-sidebar-border bg-sidebar md:block',
          open ? 'border-r' : 'border-r-0',
        )}
        aria-label="Conversations"
        aria-hidden={!open}
        inert={!open}
      >
        <motion.div
          initial={false}
          animate={{ opacity: open ? 1 : 0, x: open ? 0 : -12 }}
          transition={{ duration: 0.18 }}
          className="h-full"
          style={{ width: SIDEBAR_WIDTH }}
        >
          <SidebarContent />
        </motion.div>
      </motion.aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" showClose={false} className="w-[min(86vw,300px)] bg-sidebar p-0 md:hidden">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent mobile onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}

function SidebarContent({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useHasHydrated(useConversationStore);
  const conversations = useConversationStore(useShallow(selectConversationList));
  const setSidebarOpen = useUIStore((state) => state.setSidebarOpen);
  const setMobileOpen = useUIStore((state) => state.setMobileNavOpen);
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matches = needle
      ? conversations.filter(
          (conversation) =>
            conversation.title.toLowerCase().includes(needle) ||
            conversation.messages.some((message) =>
              message.parts.some((part) => part.type === 'text' && part.text.toLowerCase().includes(needle)),
            ),
        )
      : conversations;
    return groupByDate(matches, (conversation) => conversation.updatedAt);
  }, [conversations, query]);

  const newChat = () => {
    router.push('/');
    onNavigate?.();
    requestComposerFocus();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between px-3">
        <Link href="/" onClick={onNavigate} className="rounded-lg px-1 outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
          <Logo />
        </Link>
        {mobile ? (
          <Button variant="subtle" size="icon-sm" aria-label="Close navigation" onClick={() => setMobileOpen(false)}>
            <X />
          </Button>
        ) : (
          <SimpleTooltip label="Close sidebar" shortcut="⌘B" side="right">
            <Button variant="subtle" size="icon-sm" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}>
              <PanelLeftClose />
            </Button>
          </SimpleTooltip>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-1 px-3 pb-2">
        <Button variant="outline" className="h-10 justify-start gap-2.5 bg-background px-3 shadow-none" onClick={newChat}>
          <SquarePen className="size-4" />
          New chat
          <Kbd className="ml-auto hidden bg-transparent md:inline-flex">⌘⇧O</Kbd>
        </Button>
        <label className="relative mt-1 block">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-foreground" />
          <span className="sr-only">Search conversations</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && setQuery('')}
            placeholder="Search conversations"
            data-sidebar-search
            className="h-9 w-full rounded-lg bg-sidebar-accent/60 pr-3 pl-9 text-sm outline-none placeholder:text-subtle-foreground focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </label>
        <Link
          href="/datasets"
          onClick={onNavigate}
          className={cn(
            'mt-1 flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors',
            pathname.startsWith('/datasets')
              ? 'bg-sidebar-accent font-medium text-foreground'
              : 'text-sidebar-foreground/85 hover:bg-sidebar-accent/70 hover:text-foreground',
          )}
        >
          <Database className="size-4 text-muted-foreground" />
          Datasets
        </Link>
      </div>

      <nav className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 pb-3" aria-label="Recent conversations">
        {!hydrated ? (
          <div className="flex flex-col gap-2 pt-4">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-7" style={{ width: `${88 - index * 7}%` }} />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <p className="px-2.5 pt-6 text-center text-[13px] text-muted-foreground">
            {query ? 'No conversations match your search.' : 'Your conversations will appear here.'}
          </p>
        ) : (
          groups.map((group) => (
            <section key={group.key} className="pt-4 first:pt-2">
              <h3 className="px-2.5 pb-1.5 text-xs font-medium text-subtle-foreground">{group.label}</h3>
              <ul className="flex flex-col gap-px">
                {group.items.map((conversation) => (
                  <ConversationItem
                    key={conversation.id}
                    conversation={conversation}
                    active={pathname === `/chat/${conversation.id}`}
                    onNavigate={onNavigate}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </nav>

      <div className="shrink-0 border-t border-sidebar-border p-2">
        <SidebarUserMenu />
      </div>
    </div>
  );
}
