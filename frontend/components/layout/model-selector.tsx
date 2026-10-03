'use client';

import { Check, ChevronDown, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MODELS } from '@/lib/config';
import { cn } from '@/lib/utils';
import { usePreferencesStore } from '@/store/preferences-store';

export function ModelSelector({ className }: { className?: string }) {
  const modelId = usePreferencesStore((state) => state.modelId);
  const setModel = usePreferencesStore((state) => state.setModel);
  const current = MODELS.find((model) => model.id === modelId) ?? MODELS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          'group flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40 data-[state=open]:bg-accent',
          className,
        )}
      >
        <Sparkles className="size-4 text-brand" />
        <span className="truncate">{current.name}</span>
        <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-80">
        <DropdownMenuLabel>Model</DropdownMenuLabel>
        {MODELS.map((model) => (
          <DropdownMenuItem key={model.id} onSelect={() => setModel(model.id)} className="items-start py-2">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center gap-2 font-medium text-foreground">
                {model.name}
                {model.badge ? <Badge variant="brand">{model.badge}</Badge> : null}
              </span>
              <span className="text-xs leading-snug text-muted-foreground">{model.description}</span>
            </span>
            <Check className={cn('mt-0.5 size-4 !text-foreground', model.id === current.id ? 'opacity-100' : 'opacity-0')} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
