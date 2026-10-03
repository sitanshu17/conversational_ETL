export type TransformationOperation =
  | 'drop_null_rows'
  | 'fill_missing'
  | 'standardize_country'
  | 'normalize_dates'
  | 'deduplicate'
  | 'trim_whitespace'
  | 'normalize_case'
  | 'cap_outliers'
  | 'cast_types'
  | 'write_output';

export interface TransformationStep {
  id: string;
  operation: TransformationOperation;
  title: string;
  description: string;
  columns: string[];
  /** Human-readable estimate of what the step will change. */
  impact?: string;
}

export interface TransformationPlan {
  id: string;
  datasetId: string;
  datasetName: string;
  title: string;
  steps: TransformationStep[];
  createdAt: string;
}

export type WorkflowRunStatus = 'queued' | 'running' | 'succeeded' | 'failed';

export type WorkflowStageStatus = 'pending' | 'running' | 'complete' | 'failed';

export interface WorkflowStage {
  id: string;
  label: string;
  detail?: string;
  status: WorkflowStageStatus;
  startedAt?: string;
  finishedAt?: string;
}

export interface WorkflowRun {
  id: string;
  planId: string;
  planTitle: string;
  datasetId: string;
  datasetName: string;
  status: WorkflowRunStatus;
  progress: number;
  stages: WorkflowStage[];
  outputDatasetId?: string;
  rowsIn: number;
  rowsOut?: number;
  createdAt: string;
  finishedAt?: string;
}
