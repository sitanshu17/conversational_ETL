'use client';

import { ArrowLeft, Check, Download, MessageSquare, ShieldCheck, Table2, Trash2, ListTree } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { PanelEmpty } from '@/components/layout/panel-empty';
import { QualityReportView } from '@/components/quality/quality-report';
import { SchemaView } from '@/components/schema/schema-view';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/misc';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDataset, useDatasetRows, useDeleteDataset, useQualityReport } from '@/hooks/use-datasets';
import { requestComposerFocus } from '@/lib/chat/events';
import { formatBytes, formatDateTime, formatNumber } from '@/lib/format';
import { datasetService } from '@/services/dataset-service';
import { useDatasetStore } from '@/store/dataset-store';
import { DataTable } from './data-table';
import { FormatIcon, SourceBadge } from './dataset-meta';

export function DatasetDetail({ datasetId }: { datasetId: string }) {
  const router = useRouter();
  const { data: dataset, isPending, isError } = useDataset(datasetId);
  const { data: rows } = useDatasetRows(datasetId);
  const { data: report } = useQualityReport(datasetId);
  const activeId = useDatasetStore((state) => state.activeDatasetId);
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);
  const remove = useDeleteDataset();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (isError) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <PanelEmpty
          icon={Table2}
          title="Dataset not found"
          description="It may have been deleted, or the workspace backend restarted."
          action={
            <Button size="sm" variant="outline" asChild>
              <Link href="/datasets">Back to datasets</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (isPending || !dataset) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-8 md:px-8">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="mt-4 h-[60vh] rounded-xl" />
      </div>
    );
  }

  const active = activeId === dataset.id;
  const askInChat = () => {
    setActiveDataset(dataset.id);
    router.push('/');
    requestComposerFocus();
  };

  return (
    <div className="scrollbar-thin flex min-h-0 flex-1 flex-col overflow-y-auto">
      <title>{`${dataset.name} · Datasets`}</title>
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 md:px-8">
        <Link href="/datasets" className="mb-4 flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Datasets
        </Link>
        <PageHeader
          title={
            <span className="flex items-center gap-3">
              <FormatIcon format={dataset.format} className="size-9" />
              <span className="truncate">{dataset.name}</span>
              <SourceBadge source={dataset.source} />
            </span>
          }
          description={
            <span className="tabular-nums">
              {dataset.fileName} · {formatNumber(dataset.rowCount)} rows · {dataset.columnCount} columns · {formatBytes(dataset.sizeBytes)} · added{' '}
              {formatDateTime(dataset.createdAt)}
            </span>
          }
          actions={
            <>
              <Button variant="outline" size="sm" onClick={() => setActiveDataset(dataset.id)} disabled={active}>
                {active ? <Check /> : null}
                {active ? 'Active dataset' : 'Set as active'}
              </Button>
              <Button variant="outline" size="sm" onClick={askInChat}>
                <MessageSquare /> Ask in chat
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Download /> Download
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <a href={datasetService.downloadUrl(dataset.id, 'csv')} download>
                      CSV (comma-separated)
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href={datasetService.downloadUrl(dataset.id, 'tsv')} download>
                      TSV (tab-separated)
                    </a>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="subtle" size="icon-sm" aria-label="Delete dataset" onClick={() => setConfirmOpen(true)}>
                <Trash2 />
              </Button>
            </>
          }
        />

        <Tabs defaultValue="data" className="flex min-h-0 flex-1 flex-col gap-4">
          <TabsList className="w-fit">
            <TabsTrigger value="data" className="px-3">
              <Table2 /> Data
            </TabsTrigger>
            <TabsTrigger value="schema" className="px-3">
              <ListTree /> Schema
            </TabsTrigger>
            <TabsTrigger value="quality" className="px-3">
              <ShieldCheck /> Quality {report ? <span className="text-muted-foreground tabular-nums">{report.score}</span> : null}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="data" className="flex min-h-[60vh] flex-col">
            <DataTable columns={dataset.columns} rows={rows?.rows} totalRows={rows?.total} className="h-[calc(100dvh-19rem)] min-h-[28rem]" />
          </TabsContent>
          <TabsContent value="schema">
            <SchemaView data={{ datasetId: dataset.id, datasetName: dataset.name, rowCount: dataset.rowCount, columns: dataset.columns }} />
          </TabsContent>
          <TabsContent value="quality">
            {report ? <QualityReportView report={report} /> : <Skeleton className="h-96 rounded-2xl" />}
          </TabsContent>
        </Tabs>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Delete ${dataset.name}?`}
        description="The dataset and its rows are removed from this workspace. This can't be undone."
        onConfirm={() => remove.mutate(dataset.id, { onSuccess: () => router.push('/datasets') })}
      />
    </div>
  );
}
