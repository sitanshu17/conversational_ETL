'use client';

import { Check, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, Kbd } from '@/components/ui/misc';
import { disposeChat } from '@/lib/chat/chat-registry';
import { CURRENT_USER, MODELS } from '@/lib/config';
import { cn } from '@/lib/utils';
import { useConversationStore } from '@/store/conversation-store';
import { usePreferencesStore, type ThemePreference } from '@/store/preferences-store';

function Section({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-20 gap-4 border-b border-border py-8 last:border-b-0 md:grid-cols-[240px_1fr] md:gap-10">
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const THEMES: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

const SHORTCUTS = [
  { keys: ['Enter'], label: 'Send message' },
  { keys: ['Shift', 'Enter'], label: 'New line' },
  { keys: ['Esc'], label: 'Stop generating' },
  { keys: ['⌘', 'Shift', 'O'], label: 'New chat' },
  { keys: ['⌘', 'K'], label: 'Search conversations' },
  { keys: ['⌘', 'B'], label: 'Toggle sidebar' },
  { keys: ['⌘', '.'], label: 'Toggle context panel' },
  { keys: ['/'], label: 'Focus the composer' },
];

export function SettingsView() {
  const theme = usePreferencesStore((state) => state.theme);
  const setTheme = usePreferencesStore((state) => state.setTheme);
  const modelId = usePreferencesStore((state) => state.modelId);
  const setModel = usePreferencesStore((state) => state.setModel);
  const conversationCount = useConversationStore((state) => Object.keys(state.conversations).length);
  const [confirmClear, setConfirmClear] = useState(false);

  const clearConversations = () => {
    for (const id of Object.keys(useConversationStore.getState().conversations)) disposeChat(id);
    useConversationStore.getState().clearAll();
    toast.success('All conversations deleted');
  };

  return (
    <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-4 py-8 md:px-8">
        <PageHeader title="Settings" description="Manage your profile, appearance, and workspace preferences." className="pb-2" />

        <Section id="profile" title="Profile" description="How you appear to teammates in this workspace.">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Avatar className="size-12">
                <AvatarFallback className="text-sm">{CURRENT_USER.initials}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium">{CURRENT_USER.name}</p>
                <p className="text-sm text-muted-foreground">{CURRENT_USER.email}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Display name</span>
                <Input defaultValue={CURRENT_USER.name} />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">Email</span>
                <Input defaultValue={CURRENT_USER.email} disabled />
              </label>
            </div>
          </div>
        </Section>

        <Section id="appearance" title="Appearance" description="Choose light, dark, or follow your system setting.">
          <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Theme">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={theme === value}
                onClick={() => setTheme(value)}
                className={cn(
                  'flex flex-col items-center gap-2 rounded-xl border p-4 text-sm transition-colors',
                  theme === value ? 'border-brand bg-brand-soft/60 font-medium' : 'border-border hover:bg-accent',
                )}
              >
                <Icon className="size-5" />
                {label}
              </button>
            ))}
          </div>
        </Section>

        <Section id="model" title="Default model" description="Used for new messages. You can switch per message from the top bar.">
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Default model">
            {MODELS.map((model) => (
              <button
                key={model.id}
                type="button"
                role="radio"
                aria-checked={modelId === model.id}
                onClick={() => setModel(model.id)}
                className={cn(
                  'flex items-center gap-3 rounded-xl border p-3 text-left transition-colors',
                  modelId === model.id ? 'border-brand bg-brand-soft/50' : 'border-border hover:bg-accent',
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {model.name}
                    {model.badge ? <Badge variant="brand">{model.badge}</Badge> : null}
                  </span>
                  <span className="text-xs text-muted-foreground">{model.description}</span>
                </span>
                {modelId === model.id ? <Check className="size-4 text-brand" /> : null}
              </button>
            ))}
          </div>
        </Section>

        <Section id="shortcuts" title="Keyboard shortcuts" description="Use Ctrl instead of ⌘ on Windows and Linux.">
          <ul className="divide-y divide-border rounded-xl border border-border">
            {SHORTCUTS.map((shortcut) => (
              <li key={shortcut.label} className="flex items-center justify-between px-4 py-2.5 text-sm">
                {shortcut.label}
                <span className="flex items-center gap-1">
                  {shortcut.keys.map((key) => (
                    <Kbd key={key} className="h-6 min-w-6 px-1.5 text-[11px]">
                      {key}
                    </Kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="billing" title="Billing" description="Your plan and usage for the current period.">
          <div className="flex flex-col gap-4 rounded-2xl border border-border p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-semibold">
                  {CURRENT_USER.plan} plan <Badge variant="brand">Annual</Badge>
                </p>
                <p className="text-sm text-muted-foreground">$30 per seat / month · renews Jan 1, 2027</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => toast('Billing portal', { description: 'Billing is not connected in this demo workspace.' })}>
                Manage billing
              </Button>
            </div>
            {[
              { label: 'Rows processed', used: 1_240_000, limit: 5_000_000 },
              { label: 'Workflow runs', used: 86, limit: 500 },
              { label: 'Storage', used: 2.1, limit: 10, unit: 'GB' },
            ].map((meter) => (
              <div key={meter.label} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-sm">
                  <span>{meter.label}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {meter.used.toLocaleString()} / {meter.limit.toLocaleString()} {meter.unit ?? ''}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(meter.used / meter.limit) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section id="data" title="Data controls" description="Conversations are stored in this browser.">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
            <div>
              <p className="text-sm font-medium">Delete all conversations</p>
              <p className="text-sm text-muted-foreground">
                {conversationCount} {conversationCount === 1 ? 'conversation' : 'conversations'} stored locally. Datasets are not affected.
              </p>
            </div>
            <Button variant="destructive" size="sm" disabled={conversationCount === 0} onClick={() => setConfirmClear(true)}>
              Delete all
            </Button>
          </div>
        </Section>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Delete all conversations?"
        description="Every conversation in this browser will be permanently removed."
        confirmLabel="Delete all"
        onConfirm={clearConversations}
      />
    </div>
  );
}
