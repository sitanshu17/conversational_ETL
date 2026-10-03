'use client';

import { ExternalLink, ListTree, Table2 } from 'lucide-react';
import Link from 'next/link';
import { ResponseCard, Stat } from '@/components/chat/response-card';
import { Button } from '@/components/ui/button';
import { formatBytes, formatNumber } from '@/lib/format';
import { useDatasetStore } from '@/store/dataset-store';
import { useUIStore } from '@/store/ui-store';
import type { DatasetPreviewData } from '@/types/chat';
import { DataTable } from './data-table';
import { SourceBadge } from './dataset-meta';

export function DatasetPreviewCard({ data }: { data: DatasetPreviewData }) {
  const { dataset, columns, rows } = data;
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);
  const openContext = useUIStore((state) => state.openContext);

  const viewSchema = () => {
    setActiveDataset(dataset.id);
    openContext('schema');
  };

  return (
    <ResponseCard
      icon={Table2}
      eyebrow="Dataset preview"
      title={
        <span className="flex items-center gap-2">
          <span className="truncate">{dataset.name}</span>
          <SourceBadge source={dataset.source} />
        </span>
      }
      meta={`${dataset.fileName} · first ${rows.length} rows`}
      footer={
        <>
          <Button size="sm" asChild>
            <Link href={`/datasets/${dataset.id}`}>
              <ExternalLink /> Open Dataset
            </Link>
          </Button>
          <Button size="sm" variant="outline" onClick={viewSchema}>
            <ListTree /> View Schema
          </Button>
        </>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Rows" value={formatNumber(dataset.rowCount)} />
        <Stat label="Columns" value={dataset.columnCount} />
        <Stat label="File size" value={formatBytes(dataset.sizeBytes)} />
        <Stat label="Format" value={dataset.format.toUpperCase()} hint={dataset.sheetName ? `Sheet: ${dataset.sheetName}` : undefined} />
      </div>
      <DataTable variant="compact" columns={columns} rows={rows} maxHeight={340} />
    </ResponseCard>
  );
}
