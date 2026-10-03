'use client';

import { Bell, CircleCheck, CircleX, LoaderCircle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useWorkflowRuns } from '@/hooks/use-workflows';
import { formatNumber, formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { WorkflowRun } from '@/types/workflow';

function RunIcon({ run }: { run: WorkflowRun }) {
  if (run.status === 'succeeded') return <CircleCheck className="size-4 text-success" />;
  if (run.status === 'failed') return <CircleX className="size-4 text-danger" />;
  return <LoaderCircle className="size-4 animate-spin text-brand" />;
}

export function NotificationsMenu() {
  const { data: runs = [] } = useWorkflowRuns();
  const [seenAt, setSeenAt] = useState(0);
  const unread = runs.some((run) => new Date(run.finishedAt ?? run.createdAt).getTime() > seenAt);

  return (
    <Popover onOpenChange={(open) => open && setSeenAt(Date.now())}>
      <PopoverTrigger asChild>
        <Button variant="subtle" size="icon-sm" aria-label={unread ? 'Notifications (unread)' : 'Notifications'} className="relative">
          <Bell />
          {unread ? <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand ring-2 ring-background" /> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold">Notifications</h2>
          <span className="text-xs text-muted-foreground">{runs.length} workflow {runs.length === 1 ? 'run' : 'runs'}</span>
        </div>
        <ul className="scrollbar-thin max-h-80 overflow-y-auto p-1.5">
          {runs.map((run) => (
            <li key={run.id}>
              <Link
                href={run.outputDatasetId ? `/datasets/${run.outputDatasetId}` : `/datasets/${run.datasetId}`}
                className="flex gap-3 rounded-lg p-2.5 transition-colors hover:bg-accent"
              >
                <span className="mt-0.5">
                  <RunIcon run={run} />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium">
                    {run.status === 'succeeded' ? 'Workflow completed' : run.status === 'failed' ? 'Workflow failed' : 'Workflow running'}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {run.planTitle}
                    {run.rowsOut !== undefined ? ` · ${formatNumber(run.rowsOut)} rows` : ''}
                  </span>
                  <span className="text-[11px] text-subtle-foreground">{formatRelative(run.finishedAt ?? run.createdAt)}</span>
                </span>
              </Link>
            </li>
          ))}
          <li className={cn('flex gap-3 rounded-lg p-2.5', runs.length > 0 && 'opacity-70')}>
            <Sparkles className="mt-0.5 size-4 text-brand" />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">Welcome to your workspace</span>
              <span className="text-xs text-muted-foreground">
                Three sample datasets are loaded. Ask a question or upload your own file.
              </span>
            </span>
          </li>
        </ul>
      </PopoverContent>
    </Popover>
  );
}
