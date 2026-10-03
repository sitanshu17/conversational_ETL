'use client';

import { ListTree, Search } from 'lucide-react';
import { useState } from 'react';
import { ColumnTypeIcon } from '@/components/datasets/dataset-meta';
import { PanelEmpty, PanelSectionTitle } from '@/components/layout/panel-empty';
import { Skeleton } from '@/components/ui/misc';
import { useDataset } from '@/hooks/use-datasets';
import { formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDatasetStore } from '@/store/dataset-store';
import type { DatasetColumn } from '@/types/dataset';

export function filterColumns(columns: DatasetColumn[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return columns;
  return columns.filter(
    (column) =>
      column.name.toLowerCase().includes(needle) ||
      column.type.includes(needle) ||
      column.sampleValues.some((sample) => sample.toLowerCase().includes(needle)),
  );
}

export function SchemaTab() {
  const activeId = useDatasetStore((state) => state.activeDatasetId);
  const { data: dataset, isPending } = useDataset(activeId);
  const [query, setQuery] = useState('');

  if (!activeId) return <PanelEmpty icon={ListTree} title="No active dataset" description="Select a dataset to inspect its columns." />;
  if (isPending || !dataset) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-11 rounded-lg" />
        ))}
      </div>
    );
  }

  const columns = filterColumns(dataset.columns, query);

  return (
    <div className="flex flex-col gap-3">
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-subtle-foreground" />
        <span className="sr-only">Search columns</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Search ${dataset.columnCount} columns`}
          className="h-8 w-full rounded-lg border border-input bg-transparent pr-3 pl-8 text-[13px] outline-none placeholder:text-subtle-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
        />
      </label>
      <div>
        <PanelSectionTitle>{dataset.name}</PanelSectionTitle>
        {columns.length === 0 ? (
          <p className="px-1 py-4 text-center text-xs text-muted-foreground">No columns match “{query}”.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {columns.map((column) => {
              const nullRatio = column.nullCount / Math.max(1, dataset.rowCount);
              return (
                <li key={column.name} className="flex flex-col gap-1 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <ColumnTypeIcon type={column.type} />
                    <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] font-medium">{column.name}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">{column.type}</span>
                  </div>
                  <div className="flex items-center gap-2 pl-5.5 text-[11px] text-muted-foreground">
                    <span className="truncate">{column.sampleValues.slice(0, 3).join(' · ') || '—'}</span>
                    <span className="ml-auto flex shrink-0 items-center gap-1.5 tabular-nums">
                      {column.nullable ? (
                        <>
                          <span className="h-1 w-10 overflow-hidden rounded-full bg-muted">
                            <span
                              className={cn('block h-full rounded-full', nullRatio > 0.05 ? 'bg-danger' : nullRatio > 0.01 ? 'bg-warning' : 'bg-info')}
                              style={{ width: `${Math.max(6, nullRatio * 100)}%` }}
                            />
                          </span>
                          {formatPercent(nullRatio)} null
                        </>
                      ) : (
                        'not null'
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
