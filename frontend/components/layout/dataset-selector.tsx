'use client';

import { ChevronDown, Database, LayoutGrid, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { toast } from 'sonner';
import { FormatIcon, SourceBadge } from '@/components/datasets/dataset-meta';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/misc';
import { validateUpload } from '@/hooks/use-chat-actions';
import { useActiveDataset, useDatasets, useUploadDataset } from '@/hooks/use-datasets';
import { ACCEPT_ATTRIBUTE } from '@/lib/config';
import { formatCompact } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDatasetStore } from '@/store/dataset-store';

export function DatasetSelector({ className }: { className?: string }) {
  const { data: datasets, isPending } = useDatasets();
  const active = useActiveDataset();
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);
  const upload = useUploadDataset();
  const fileInput = useRef<HTMLInputElement>(null);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const problem = validateUpload(file);
    if (problem) return void toast.error('Unsupported file', { description: problem });
    upload.mutate(file, { onSuccess: (dataset) => toast.success(`${dataset.name} is now the active dataset`) });
  };

  if (isPending) return <Skeleton className={cn('h-8 w-40', className)} />;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            'group flex h-8 min-w-0 items-center gap-2 rounded-lg px-2.5 text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40 data-[state=open]:bg-accent',
            className,
          )}
        >
          <Database className="size-4 shrink-0 text-brand" />
          <span className="truncate">{active?.name ?? 'Select dataset'}</span>
          {active ? (
            <span className="hidden text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums sm:inline">
              {formatCompact(active.rowCount)} rows
            </span>
          ) : null}
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-80">
          <DropdownMenuLabel>Active dataset</DropdownMenuLabel>
          {datasets && datasets.length > 0 ? (
            <DropdownMenuRadioGroup value={active?.id ?? ''} onValueChange={(id) => setActiveDataset(id)}>
              {datasets.map((dataset) => (
                <DropdownMenuRadioItem key={dataset.id} value={dataset.id} className="py-2">
                  <FormatIcon format={dataset.format} className="size-7" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-medium text-foreground">{dataset.name}</span>
                      <SourceBadge source={dataset.source} />
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatCompact(dataset.rowCount)} rows · {dataset.columnCount} columns · {dataset.format.toUpperCase()}
                    </span>
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          ) : (
            <p className="px-2 py-3 text-sm text-muted-foreground">No datasets yet.</p>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => fileInput.current?.click()} disabled={upload.isPending}>
            <Upload /> {upload.isPending ? 'Uploading…' : 'Upload dataset…'}
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/datasets">
              <LayoutGrid /> Browse all datasets
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={fileInput}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="hidden"
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
    </>
  );
}
