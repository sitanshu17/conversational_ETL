'use client';

import { Bookmark, Check, Copy, LoaderCircle, Maximize2, Play, SquareTerminal } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { HighlightedCode } from '@/components/chat/code-block';
import { DataTable } from '@/components/datasets/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCopyToClipboard } from '@/hooks/use-copy';
import { useExecuteQuery } from '@/hooks/use-workflows';
import { formatDuration, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { usePreferencesStore } from '@/store/preferences-store';
import type { GeneratedQuery, QueryResult } from '@/types/sql';

function Toolbar({
  query,
  onRun,
  running,
  onExpand,
}: {
  query: GeneratedQuery;
  onRun: () => void;
  running: boolean;
  onExpand?: () => void;
}) {
  const { copied, copy } = useCopyToClipboard();
  const saveQuery = usePreferencesStore((state) => state.saveQuery);
  const saved = usePreferencesStore((state) => state.savedQueries.some((item) => item.sql === query.sql));

  return (
    <div className="flex h-11 items-center gap-2 border-b border-border bg-code-header px-3">
      <SquareTerminal className="size-4 text-muted-foreground" />
      <span className="min-w-0 truncate text-[13px] font-medium">{query.title}</span>
      <Badge variant="outline" className="hidden font-mono sm:inline-flex">
        {query.dialect}
      </Badge>
      <div className="ml-auto flex items-center gap-0.5">
        <SimpleTooltip label={copied ? 'Copied' : 'Copy SQL'}>
          <Button variant="subtle" size="icon-xs" aria-label="Copy SQL" onClick={() => copy(query.sql)}>
            {copied ? <Check className="text-success" /> : <Copy />}
          </Button>
        </SimpleTooltip>
        <SimpleTooltip label={saved ? 'Saved to Workflows' : 'Save query'}>
          <Button
            variant="subtle"
            size="icon-xs"
            aria-label="Save query"
            onClick={() => {
              saveQuery({ title: query.title, sql: query.sql, datasetId: query.datasetId });
              toast.success('Query saved', { description: 'Find it under Workflows → Saved SQL.' });
            }}
          >
            <Bookmark className={cn(saved && 'fill-current text-brand')} />
          </Button>
        </SimpleTooltip>
        {onExpand ? (
          <SimpleTooltip label="Expand">
            <Button variant="subtle" size="icon-xs" aria-label="Expand editor" onClick={onExpand}>
              <Maximize2 />
            </Button>
          </SimpleTooltip>
        ) : null}
        <Button size="xs" variant="brand" className="ml-1" onClick={onRun} disabled={running}>
          {running ? <LoaderCircle className="animate-spin" /> : <Play />}
          {running ? 'Running' : 'Run'}
        </Button>
      </div>
    </div>
  );
}

function Results({ result, error }: { result?: QueryResult; error?: Error | null }) {
  if (error) {
    return <div className="border-t border-border bg-danger-soft px-4 py-3 text-sm text-danger">{error.message}</div>;
  }
  if (!result) return null;
  return (
    <div className="border-t border-border bg-card p-3">
      <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
        <Check className="size-3.5 text-success" />
        <span className="tabular-nums">
          {formatNumber(result.rowCount)} {result.rowCount === 1 ? 'row' : 'rows'} · {formatDuration(result.durationMs)}
          {result.rows.length < result.rowCount ? ` · showing ${formatNumber(result.rows.length)}` : ''}
        </span>
      </div>
      <DataTable variant="compact" columns={result.columns} rows={result.rows} maxHeight={320} />
    </div>
  );
}

export function SqlBlock({ query }: { query: GeneratedQuery }) {
  const execute = useExecuteQuery();
  const [expanded, setExpanded] = useState(false);
  const run = () => execute.mutate(query.id);

  return (
    <section className="not-prose my-4 overflow-hidden rounded-2xl border border-border bg-code shadow-xs">
      <Toolbar query={query} onRun={run} running={execute.isPending} onExpand={() => setExpanded(true)} />
      <div className="scrollbar-thin max-h-80 overflow-auto px-3 py-3">
        <HighlightedCode code={query.sql} language="sql" lineNumbers />
      </div>
      <Results result={execute.data} error={execute.error} />

      <Dialog open={expanded} onOpenChange={setExpanded}>
        <DialogContent className="flex max-h-[90dvh] max-w-5xl flex-col gap-0 overflow-hidden p-0">
          <div className="px-5 pt-5 pb-3">
            <DialogTitle>{query.title}</DialogTitle>
            <DialogDescription>Generated {query.dialect} · table {query.spec.table}</DialogDescription>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-border bg-code">
            <Toolbar query={query} onRun={run} running={execute.isPending} />
            <div className="scrollbar-thin overflow-auto px-4 py-4">
              <HighlightedCode code={query.sql} language="sql" lineNumbers className="text-sm leading-7" />
            </div>
            <div className="scrollbar-thin min-h-0 overflow-auto">
              <Results result={execute.data} error={execute.error} />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
