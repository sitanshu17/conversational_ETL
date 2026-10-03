'use client';

import { DatasetPreviewCard } from '@/components/datasets/dataset-preview-card';
import { QualityReportView } from '@/components/quality/quality-report';
import { SchemaView } from '@/components/schema/schema-view';
import { SqlBlock } from '@/components/sql/sql-block';
import { TransformationPlanView } from '@/components/workflow/transformation-plan';
import { WorkflowExecutionPanel } from '@/components/workflow/workflow-execution';
import type { EtlMessagePart } from '@/types/chat';
import { Markdown } from './markdown';

/** Maps each UI message part to its renderer — markdown text or a rich ETL component. */
export function MessagePart({ part, streaming }: { part: EtlMessagePart; streaming: boolean }) {
  switch (part.type) {
    case 'text':
      return part.text ? <Markdown streaming={streaming && part.state === 'streaming'}>{part.text}</Markdown> : null;
    case 'data-dataset-preview':
      return <DatasetPreviewCard data={part.data} />;
    case 'data-schema':
      return <SchemaView data={part.data} />;
    case 'data-quality-report':
      return <QualityReportView report={part.data} />;
    case 'data-transformation-plan':
      return <TransformationPlanView plan={part.data} />;
    case 'data-sql':
      return <SqlBlock query={part.data} />;
    case 'data-workflow-run':
      return <WorkflowExecutionPanel reference={part.data} />;
    default:
      // Suggestions render below the message; step markers and unknown parts are not shown.
      return null;
  }
}
