'use client';

import { ListTree, Search } from 'lucide-react';
import { useState } from 'react';
import { ResponseCard } from '@/components/chat/response-card';
import { ColumnTypeBadge } from '@/components/datasets/dataset-meta';
import { Badge } from '@/components/ui/badge';
import { formatNumber } from '@/lib/format';
import type { SchemaData } from '@/types/chat';
import { filterColumns } from './schema-tab';

export function SchemaView({ data }: { data: SchemaData }) {
  const [query, setQuery] = useState('');
  const columns = filterColumns(data.columns, query);
  const nullable = data.columns.filter((column) => column.nullable).length;

  return (
    <ResponseCard
      icon={ListTree}
      eyebrow="Schema"
      title={data.datasetName}
      meta={`${data.columns.length} columns · ${nullable} nullable`}
    >
      <label className="relative mb-3 block sm:max-w-64">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle-foreground" />
        <span className="sr-only">Search columns</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search columns"
          className="h-8 w-full rounded-lg border border-input bg-transparent pr-2 pl-8 text-xs outline-none placeholder:text-subtle-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
        />
      </label>
      <div className="scrollbar-thin max-h-96 overflow-auto rounded-xl border border-border">
        <table className="w-full min-w-[640px] border-separate border-spacing-0 text-[13px]">
          <thead className="sticky top-0 z-10">
            <tr className="text-left text-xs text-muted-foreground">
              {['Column', 'Type', 'Nullable', 'Unique', 'Sample values'].map((heading) => (
                <th key={heading} scope="col" className="h-9 border-b border-border bg-muted/90 px-3 font-medium backdrop-blur-sm">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {columns.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-sm text-muted-foreground">
                  No columns match “{query}”.
                </td>
              </tr>
            ) : (
              columns.map((column) => (
                <tr key={column.name} className="hover:bg-accent/40">
                  <td className="border-b border-border/70 px-3 py-2 font-mono text-[12.5px] font-medium">{column.name}</td>
                  <td className="border-b border-border/70 px-3 py-2">
                    <ColumnTypeBadge type={column.type} />
                  </td>
                  <td className="border-b border-border/70 px-3 py-2">
                    {column.nullable ? (
                      <Badge variant={column.nullCount / Math.max(1, data.rowCount) > 0.05 ? 'warning' : 'outline'}>
                        yes · {formatNumber(column.nullCount)}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">no</span>
                    )}
                  </td>
                  <td className="border-b border-border/70 px-3 py-2 text-xs text-muted-foreground tabular-nums">
                    {formatNumber(column.uniqueCount)}
                  </td>
                  <td className="max-w-72 border-b border-border/70 px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {column.sampleValues.slice(0, 3).map((sample) => (
                        <span
                          key={sample}
                          className="max-w-40 truncate rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                          title={sample}
                        >
                          {sample}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </ResponseCard>
  );
}
