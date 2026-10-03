'use client';

import { ArrowRight, Check, CircleCheck, CircleX, Code2, Copy, LoaderCircle, Trash2, Workflow } from 'lucide-react';
import Link from 'next/link';
import { PanelEmpty, PanelSectionTitle } from '@/components/layout/panel-empty';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCopyToClipboard } from '@/hooks/use-copy';
import { useWorkflowRuns } from '@/hooks/use-workflows';
import { formatCompact, formatDuration, formatRelative } from '@/lib/format';
import { usePreferencesStore, type SavedQuery } from '@/store/preferences-store';
import type { WorkflowRun } from '@/types/workflow';

function StatusIcon({ status }: { status: WorkflowRun['status'] }) {
  if (status === 'succeeded') return <CircleCheck className="size-4 text-success" />;
  if (status === 'failed') return <CircleX className="size-4 text-danger" />;
  return <LoaderCircle className="size-4 animate-spin text-brand" />;
}

export function WorkflowsTab() {
  const { data: runs, isPending } = useWorkflowRuns();
  const savedQueries = usePreferencesStore((state) => state.savedQueries);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <PanelSectionTitle>Transformation history</PanelSectionTitle>
        {isPending ? (
          <Skeleton className="h-20 rounded-xl" />
        ) : !runs || runs.length === 0 ? (
          <PanelEmpty
            icon={Workflow}
            title="No workflows yet"
            description="Ask for a transformation pipeline, then press Run pipeline to execute it."
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {runs.map((run) => (
              <li key={run.id} className="rounded-xl border border-border p-3">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5">
                    <StatusIcon status={run.status} />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-sm font-medium">{run.planTitle}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                      {formatCompact(run.rowsIn)} rows
                      {run.rowsOut !== undefined ? (
                        <>
                          <ArrowRight className="size-3" />
                          {formatCompact(run.rowsOut)}
                        </>
                      ) : null}
                      <span aria-hidden>·</span>
                      {run.finishedAt
                        ? formatDuration(new Date(run.finishedAt).getTime() - new Date(run.createdAt).getTime())
                        : `${Math.round(run.progress * 100)}%`}
                      <span aria-hidden>·</span>
                      {formatRelative(run.createdAt)}
                    </span>
                    {run.outputDatasetId ? (
                      <Link href={`/datasets/${run.outputDatasetId}`} className="mt-1 text-xs font-medium text-brand hover:underline">
                        Open output dataset →
                      </Link>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <PanelSectionTitle>Saved SQL</PanelSectionTitle>
        {savedQueries.length === 0 ? (
          <PanelEmpty icon={Code2} title="No saved queries" description="Use Save on any generated SQL block to keep it here." />
        ) : (
          <ul className="flex flex-col gap-2">
            {savedQueries.map((query) => (
              <SavedQueryItem key={query.id} query={query} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function SavedQueryItem({ query }: { query: SavedQuery }) {
  const removeQuery = usePreferencesStore((state) => state.removeQuery);
  const { copied, copy } = useCopyToClipboard();

  return (
    <li className="group/query rounded-xl border border-border">
      <div className="flex items-center gap-2 px-3 pt-2.5">
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{query.title}</span>
        <SimpleTooltip label={copied ? 'Copied' : 'Copy SQL'}>
          <Button variant="subtle" size="icon-xs" aria-label="Copy SQL" onClick={() => copy(query.sql)}>
            {copied ? <Check className="text-success" /> : <Copy />}
          </Button>
        </SimpleTooltip>
        <SimpleTooltip label="Remove">
          <Button variant="subtle" size="icon-xs" aria-label="Remove saved query" onClick={() => removeQuery(query.id)}>
            <Trash2 />
          </Button>
        </SimpleTooltip>
      </div>
      <pre className="scrollbar-thin mx-3 mt-1.5 mb-3 max-h-24 overflow-auto rounded-lg bg-code p-2 font-mono text-[11px] leading-relaxed text-muted-foreground">
        {query.sql}
      </pre>
    </li>
  );
}
