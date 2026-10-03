'use client';

import { motion } from 'framer-motion';
import { Check, CloudUpload, Database, MessageSquare, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { DropOverlay } from '@/components/chat/drop-overlay';
import { PageHeader } from '@/components/layout/page-header';
import { PanelEmpty } from '@/components/layout/panel-empty';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { validateUpload } from '@/hooks/use-chat-actions';
import { useDatasets, useUploadDataset } from '@/hooks/use-datasets';
import { useFileDrop } from '@/hooks/use-file-drop';
import { requestComposerFocus } from '@/lib/chat/events';
import { ACCEPT_ATTRIBUTE } from '@/lib/config';
import { formatBytes, formatNumber, formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDatasetStore } from '@/store/dataset-store';
import { FormatIcon, SourceBadge } from './dataset-meta';

export function DatasetsBrowser() {
  const router = useRouter();
  const { data: datasets, isPending } = useDatasets();
  const activeId = useDatasetStore((state) => state.activeDatasetId);
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);
  const upload = useUploadDataset();
  const fileInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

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

  const visible = (datasets ?? []).filter((dataset) =>
    `${dataset.name} ${dataset.fileName}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const chatAbout = (id: string) => {
    setActiveDataset(id);
    router.push('/');
    requestComposerFocus();
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" {...dropProps}>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 md:px-8">
          <PageHeader
            title="Datasets"
            description="Files in this workspace. Drop a CSV, TSV, or Excel file anywhere on this page to upload."
            actions={
              <>
                <label className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle-foreground" />
                  <span className="sr-only">Filter datasets</span>
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Filter datasets"
                    className="h-9 w-56 rounded-lg border border-input bg-transparent pr-3 pl-9 text-sm outline-none placeholder:text-subtle-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
                  />
                </label>
                <Button onClick={() => fileInput.current?.click()} disabled={upload.isPending}>
                  <CloudUpload /> {upload.isPending ? 'Uploading…' : 'Upload'}
                </Button>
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
              </>
            }
          />

          {isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="h-44 rounded-2xl" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <PanelEmpty
              icon={Database}
              title={query ? 'No datasets match your filter' : 'No datasets yet'}
              description="Upload a CSV, TSV, or Excel file to get started."
              className="py-16"
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((dataset, index) => {
                const active = dataset.id === activeId;
                return (
                  <motion.article
                    key={dataset.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                    className={cn(
                      'group relative flex flex-col gap-4 rounded-2xl border bg-card p-4 transition-[border-color,box-shadow] hover:shadow-sm',
                      active ? 'border-brand/40' : 'border-border hover:border-border-strong',
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <FormatIcon format={dataset.format} className="size-10" />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <Link href={`/datasets/${dataset.id}`} className="truncate font-medium after:absolute after:inset-0 after:rounded-2xl">
                          {dataset.name}
                        </Link>
                        <div className="flex items-center gap-1.5">
                          <SourceBadge source={dataset.source} />
                          {active ? (
                            <span className="flex items-center gap-1 text-xs font-medium text-brand">
                              <Check className="size-3" /> Active
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <dl className="grid grid-cols-3 gap-2 text-center">
                      {[
                        ['Rows', formatNumber(dataset.rowCount)],
                        ['Columns', String(dataset.columnCount)],
                        ['Size', formatBytes(dataset.sizeBytes)],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-lg bg-muted/60 px-2 py-1.5">
                          <dt className="text-[11px] text-muted-foreground">{label}</dt>
                          <dd className="text-sm font-medium whitespace-nowrap tabular-nums">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">Added {formatRelative(dataset.createdAt)}</span>
                      <Button size="xs" variant="outline" className="relative z-[1]" onClick={() => chatAbout(dataset.id)}>
                        <MessageSquare /> Ask about it
                      </Button>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <DropOverlay visible={isDragging} />
    </div>
  );
}
