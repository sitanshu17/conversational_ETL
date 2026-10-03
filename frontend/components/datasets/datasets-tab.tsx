'use client';

import { Database, Download, Ellipsis, ExternalLink, Trash2, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { PanelEmpty, PanelSectionTitle } from '@/components/layout/panel-empty';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/misc';
import { validateUpload } from '@/hooks/use-chat-actions';
import { useDatasets, useDeleteDataset, useUploadDataset } from '@/hooks/use-datasets';
import { useFileDrop } from '@/hooks/use-file-drop';
import { ACCEPT_ATTRIBUTE } from '@/lib/config';
import { formatBytes, formatCompact, formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import { datasetService } from '@/services/dataset-service';
import { useDatasetStore } from '@/store/dataset-store';
import type { DatasetSummary } from '@/types/dataset';
import { FormatIcon, SourceBadge } from './dataset-meta';

export function DatasetsTab() {
  const { data: datasets, isPending, isError, refetch } = useDatasets();
  const activeId = useDatasetStore((state) => state.activeDatasetId);
  const upload = useUploadDataset();
  const fileInput = useRef<HTMLInputElement>(null);

  const onFiles = (files: File[]) => {
    for (const file of files) {
      const problem = validateUpload(file);
      if (problem) {
        toast.error('Unsupported file', { description: problem });
        continue;
      }
      upload.mutate(file, { onSuccess: (dataset) => toast.success(`${dataset.name} uploaded`) });
    }
  };
  const { isDragging, dropProps } = useFileDrop(onFiles, upload.isPending);

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        {...dropProps}
        className={cn(
          'flex items-center gap-3 rounded-xl border border-dashed px-3 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
          isDragging ? 'border-brand bg-brand-soft' : 'border-border-strong hover:border-brand/60 hover:bg-accent/50',
        )}
      >
        <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand">
          <Upload className={cn('size-4', upload.isPending && 'animate-bounce')} />
        </span>
        <span className="flex flex-col">
          <span className="text-sm font-medium">{upload.isPending ? 'Uploading…' : 'Upload dataset'}</span>
          <span className="text-xs text-muted-foreground">Drop CSV, TSV, or Excel · up to 50 MB</span>
        </span>
      </button>
      <input
        ref={fileInput}
        type="file"
        multiple
        accept={ACCEPT_ATTRIBUTE}
        className="hidden"
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />

      <div>
        <PanelSectionTitle>{datasets ? `${datasets.length} datasets` : 'Datasets'}</PanelSectionTitle>
        {isPending ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <PanelEmpty
            icon={Database}
            title="Couldn't load datasets"
            action={
              <Button size="xs" variant="outline" onClick={() => refetch()}>
                Retry
              </Button>
            }
          />
        ) : datasets.length === 0 ? (
          <PanelEmpty icon={Database} title="No datasets yet" description="Upload a file to start exploring." />
        ) : (
          <ul className="flex flex-col gap-1">
            {datasets.map((dataset) => (
              <DatasetRow key={dataset.id} dataset={dataset} active={dataset.id === activeId} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function DatasetRow({ dataset, active }: { dataset: DatasetSummary; active: boolean }) {
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);
  const remove = useDeleteDataset();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <li
      className={cn(
        'group/row relative flex items-center gap-3 rounded-xl border p-2.5 transition-colors',
        active ? 'border-brand/40 bg-brand-soft/60' : 'border-transparent hover:bg-accent/60',
      )}
    >
      <button
        type="button"
        onClick={() => setActiveDataset(dataset.id)}
        className="absolute inset-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        aria-label={`Set ${dataset.name} as active dataset`}
        aria-pressed={active}
      />
      <FormatIcon format={dataset.format} />
      <div className="pointer-events-none flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium">{dataset.name}</span>
          <SourceBadge source={dataset.source} />
        </div>
        <span className="truncate text-xs text-muted-foreground tabular-nums">
          {formatCompact(dataset.rowCount)} rows · {dataset.columnCount} cols · {formatBytes(dataset.sizeBytes)} ·{' '}
          {formatRelative(dataset.createdAt)}
        </span>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Actions for ${dataset.name}`}
          className="relative flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity outline-none group-hover/row:opacity-100 hover:bg-background hover:text-foreground focus-visible:opacity-100 data-[state=open]:opacity-100 max-md:opacity-100"
        >
          <Ellipsis className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link href={`/datasets/${dataset.id}`}>
              <ExternalLink /> Open dataset
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a href={datasetService.downloadUrl(dataset.id)} download>
              <Download /> Download CSV
            </a>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirmOpen(true)}>
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete ${dataset.name}?`}
        description="The dataset and its rows are removed from this workspace. Conversations that reference it keep their previews."
        onConfirm={() => remove.mutate(dataset.id)}
      />
    </li>
  );
}
