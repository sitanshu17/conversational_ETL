export type CellValue = string | number | boolean | null;

export type DatasetRow = Record<string, CellValue>;

export type ColumnType = 'string' | 'integer' | 'decimal' | 'boolean' | 'date' | 'email' | 'category';

export type DatasetFormat = 'csv' | 'tsv' | 'xlsx' | 'xls';

export type DatasetSource = 'upload' | 'sample' | 'transformed';

export interface DatasetColumn {
  name: string;
  type: ColumnType;
  nullable: boolean;
  nullCount: number;
  uniqueCount: number;
  sampleValues: string[];
  /** Present for numeric columns. */
  stats?: { min: number; max: number; mean: number };
}

export interface DatasetSummary {
  id: string;
  name: string;
  fileName: string;
  format: DatasetFormat;
  source: DatasetSource;
  rowCount: number;
  columnCount: number;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
  /** For transformed datasets: the dataset this one was derived from. */
  parentId?: string;
  /** For Excel uploads: the worksheet that was imported. */
  sheetName?: string;
  encoding: string;
  delimiter?: string;
}

export interface Dataset extends DatasetSummary {
  columns: DatasetColumn[];
}

export interface DatasetRowsResponse {
  datasetId: string;
  rows: DatasetRow[];
  total: number;
  truncated: boolean;
}

export type QualityMetricKey = 'missingValues' | 'duplicates' | 'invalidRecords' | 'typeMismatches' | 'outliers';

export type IssueSeverity = 'low' | 'medium' | 'high';

export interface QualityMetric {
  key: QualityMetricKey;
  label: string;
  count: number;
  /** Share of affected rows (or cells, for missing values), 0–1. */
  ratio: number;
  severity: IssueSeverity;
  description: string;
}

export interface ColumnIssue {
  column: string;
  metric: QualityMetricKey;
  count: number;
  detail: string;
  examples: string[];
}

export interface DataQualityReport {
  datasetId: string;
  datasetName: string;
  rowCount: number;
  columnCount: number;
  /** 0–100 composite health score. */
  score: number;
  metrics: QualityMetric[];
  issues: ColumnIssue[];
  generatedAt: string;
}
