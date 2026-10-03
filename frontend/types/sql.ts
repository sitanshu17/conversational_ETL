import type { DatasetColumn, DatasetRow } from './dataset';

export type Aggregate = 'count' | 'sum' | 'avg' | 'min' | 'max';

export type FilterOperator = 'eq' | 'neq' | 'gt' | 'lt' | 'is_null' | 'is_not_null';

/**
 * Structured representation of a generated query. The mock backend executes
 * this spec directly against in-memory rows; a real backend would run the SQL.
 */
export interface QuerySpec {
  table: string;
  select: string[];
  aggregates: { fn: Aggregate; column: string | '*'; alias: string }[];
  where: { column: string; op: FilterOperator; value?: string | number }[];
  groupBy: string[];
  orderBy?: { column: string; direction: 'asc' | 'desc' };
  limit?: number;
}

export interface GeneratedQuery {
  id: string;
  datasetId: string;
  title: string;
  sql: string;
  dialect: 'postgresql' | 'duckdb';
  spec: QuerySpec;
}

export interface QueryResult {
  queryId: string;
  columns: DatasetColumn[];
  rows: DatasetRow[];
  rowCount: number;
  durationMs: number;
}
