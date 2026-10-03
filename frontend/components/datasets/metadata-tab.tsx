'use client';

import { Download, ExternalLink, GitBranch, Info } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { PanelEmpty, PanelSectionTitle } from '@/components/layout/panel-empty';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useDataset, useDatasets, useQualityReport } from '@/hooks/use-datasets';
import { formatBytes, formatDateTime, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { datasetService } from '@/services/dataset-service';
import { useDatasetStore } from '@/store/dataset-store';
import { FormatIcon, SourceBadge } from './dataset-meta';

function Field({ label, children, mono = false }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 px-3 py-2">
      <dt className="shrink-0 text-xs text-muted-foreground">{label}</dt>
      <dd className={cn('min-w-0 truncate text-right text-[13px]', mono && 'font-mono text-xs')}>{children}</dd>
    </div>
  );
}

export function MetadataTab() {
  const activeId = useDatasetStore((state) => state.activeDatasetId);
  const { data: dataset, isPending } = useDataset(activeId);
  const { data: report } = useQualityReport(activeId);
  const { data: all = [] } = useDatasets();

  if (!activeId) return <PanelEmpty icon={Info} title="No active dataset" description="Select a dataset to see file details." />;
  if (isPending || !dataset) return <Skeleton className="h-80 rounded-xl" />;

  const parent = dataset.parentId ? all.find((item) => item.id === dataset.parentId) : undefined;
  const children = all.filter((item) => item.parentId === dataset.id);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 px-1">
        <FormatIcon format={dataset.format} className="size-10" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate font-medium">{dataset.fileName}</span>
          <span className="flex items-center gap-1.5">
            <SourceBadge source={dataset.source} />
            {report ? (
              <span className="text-xs text-muted-foreground">
                Health <span className="font-medium text-foreground tabular-nums">{report.score}</span>/100
              </span>
            ) : null}
          </span>
        </div>
      </div>

      <div>
        <PanelSectionTitle>File details</PanelSectionTitle>
        <dl className="divide-y divide-border rounded-xl border border-border">
          <Field label="Format">{dataset.format.toUpperCase()}</Field>
          <Field label="Size">{formatBytes(dataset.sizeBytes)}</Field>
          <Field label="Rows">{formatNumber(dataset.rowCount)}</Field>
          <Field label="Columns">{dataset.columnCount}</Field>
          <Field label="Encoding">{dataset.encoding}</Field>
          {dataset.delimiter ? <Field label="Delimiter">{dataset.delimiter === '\t' ? 'Tab' : `“${dataset.delimiter}”`}</Field> : null}
          {dataset.sheetName ? <Field label="Sheet">{dataset.sheetName}</Field> : null}
          <Field label="Created">{formatDateTime(dataset.createdAt)}</Field>
          <Field label="Dataset ID" mono>
            {dataset.id}
          </Field>
        </dl>
      </div>

      {parent || children.length > 0 ? (
        <div>
          <PanelSectionTitle>Lineage</PanelSectionTitle>
          <ul className="flex flex-col gap-1 rounded-xl border border-border p-1.5">
            {parent ? (
              <li>
                <Link href={`/datasets/${parent.id}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] hover:bg-accent">
                  <GitBranch className="size-3.5 rotate-180 text-muted-foreground" />
                  <span className="text-muted-foreground">Derived from</span>
                  <span className="truncate font-medium">{parent.name}</span>
                </Link>
              </li>
            ) : null}
            {children.map((child) => (
              <li key={child.id}>
                <Link href={`/datasets/${child.id}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] hover:bg-accent">
                  <GitBranch className="size-3.5 text-success" />
                  <span className="text-muted-foreground">Output</span>
                  <span className="truncate font-medium">{child.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" asChild>
          <Link href={`/datasets/${dataset.id}`}>
            <ExternalLink /> Open
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <a href={datasetService.downloadUrl(dataset.id)} download>
            <Download /> CSV
          </a>
        </Button>
      </div>
    </div>
  );
}
