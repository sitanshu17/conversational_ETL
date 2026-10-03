import type { UIMessage } from 'ai';
import type { DataQualityReport, DatasetColumn, DatasetRow, DatasetSummary } from './dataset';
import type { GeneratedQuery } from './sql';
import type { TransformationPlan } from './workflow';

export type ModelId = 'refinery-pro' | 'refinery-fast' | 'refinery-sql';

/** Structured intent attached to a user message by UI affordances (buttons, uploads). */
export type MessageAction =
  | { type: 'run-plan'; planId: string }
  | { type: 'dataset-uploaded'; datasetId: string };

export interface EtlMessageMetadata {
  createdAt: number;
  modelId?: ModelId;
  datasetId?: string | null;
  action?: MessageAction;
  attachment?: { datasetId: string; name: string; rowCount: number; format: string };
}

export interface DatasetPreviewData {
  dataset: DatasetSummary;
  columns: DatasetColumn[];
  rows: DatasetRow[];
}

export interface SchemaData {
  datasetId: string;
  datasetName: string;
  rowCount: number;
  columns: DatasetColumn[];
}

export interface WorkflowRunRef {
  runId: string;
  planId: string;
  datasetId: string;
  title: string;
}

/**
 * Custom `data-*` parts the assistant can stream alongside markdown.
 * (A type alias rather than an interface so it satisfies `UIDataTypes`.)
 */
export type EtlDataParts = {
  'dataset-preview': DatasetPreviewData;
  schema: SchemaData;
  'quality-report': DataQualityReport;
  'transformation-plan': TransformationPlan;
  sql: GeneratedQuery;
  'workflow-run': WorkflowRunRef;
  suggestions: { items: string[] };
  /** Transient: progress label shown in the typing indicator. */
  status: { label: string };
  /** Transient: auto-generated conversation title. */
  title: { title: string };
};

export type EtlUIMessage = UIMessage<EtlMessageMetadata, EtlDataParts>;

export type EtlMessagePart = EtlUIMessage['parts'][number];

export type Feedback = 'up' | 'down';

export interface Conversation {
  id: string;
  title: string;
  titleSource: 'auto' | 'user';
  createdAt: number;
  updatedAt: number;
  datasetId: string | null;
  messages: EtlUIMessage[];
  feedback: Record<string, Feedback>;
}

export interface ChatRequestBody {
  id: string;
  trigger: 'submit-message' | 'regenerate-message';
  message: EtlUIMessage;
  datasetId: string | null;
  modelId: ModelId;
}
