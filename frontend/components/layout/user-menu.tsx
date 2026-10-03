'use client';

import { ChevronsUpDown, CreditCard, Keyboard, LogOut, Monitor, Moon, Settings, Sun, User } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/misc';
import { CURRENT_USER } from '@/lib/config';
import { usePreferencesStore, type ThemePreference } from '@/store/preferences-store';

function UserMenuContent({ align, side }: { align: 'start' | 'end'; side: 'top' | 'bottom' }) {
  const theme = usePreferencesStore((state) => state.theme);
  const setTheme = usePreferencesStore((state) => state.setTheme);

  return (
    <DropdownMenuContent align={align} side={side} className="w-60">
      <DropdownMenuLabel className="flex items-center gap-2.5 py-2 font-normal">
        <Avatar className="size-8">
          <AvatarFallback>{CURRENT_USER.initials}</AvatarFallback>
        </Avatar>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium text-foreground">{CURRENT_USER.name}</span>
          <span className="truncate text-xs text-muted-foreground">{CURRENT_USER.email}</span>
        </span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link href="/settings#profile">
          <User /> Profile
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <Link href="/settings">
          <Settings /> Settings
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <Link href="/settings#billing">
          <CreditCard /> Billing
        </Link>
      </DropdownMenuItem>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          {theme === 'dark' ? <Moon /> : theme === 'light' ? <Sun /> : <Monitor />} Theme
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as ThemePreference)}>
            <DropdownMenuRadioItem value="light">
              <Sun /> Light
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">
              <Moon /> Dark
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">
              <Monitor /> System
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem asChild>
        <Link href="/settings#shortcuts">
          <Keyboard /> Keyboard shortcuts
        </Link>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => toast('Signed out', { description: 'Authentication is not configured in this demo workspace.' })}>
        <LogOut /> Log out
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
}

/** Full-width profile row for the bottom of the sidebar. */
export function SidebarUserMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/40 data-[state=open]:bg-sidebar-accent">
        <Avatar>
          <AvatarFallback>{CURRENT_USER.initials}</AvatarFallback>
        </Avatar>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{CURRENT_USER.name}</span>
          <span className="truncate text-xs text-muted-foreground">{CURRENT_USER.plan} plan</span>
        </span>
        <ChevronsUpDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <UserMenuContent align="start" side="top" />
    </DropdownMenu>
  );
}

/** Compact avatar trigger for the top navigation. */
export function AvatarUserMenu({ children }: { children?: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
      >
        {children ?? (
          <Avatar className="size-8">
            <AvatarFallback>{CURRENT_USER.initials}</AvatarFallback>
          </Avatar>
        )}
      </DropdownMenuTrigger>
      <UserMenuContent align="end" side="bottom" />
    </DropdownMenu>
  );
}
