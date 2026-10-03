import 'server-only';
import { createId } from '@/lib/utils';
import type {
  DataQualityReport,
  Dataset,
  DatasetFormat,
  DatasetRow,
  DatasetSource,
  DatasetSummary,
} from '@/types/dataset';
import type { GeneratedQuery } from '@/types/sql';
import type { TransformationPlan, WorkflowRun } from '@/types/workflow';
import { toDelimited } from './parsing';
import { buildQualityReport, inferColumns } from './profiling';
import { generateCustomers, generateInventory, generateSalesOrders } from './seed';

/**
 * In-memory mock backend. State lives on `globalThis` so every route handler
 * (and hot reloads in dev) share one instance per server process.
 */
export interface StoredDataset {
  meta: Dataset;
  rows: DatasetRow[];
  report?: DataQualityReport;
}

export interface StoredRun {
  run: WorkflowRun;
  plan: TransformationPlan;
  /** Planned duration of each stage in ms. */
  durations: number[];
  startedAt: number;
}

interface Database {
  datasets: Map<string, StoredDataset>;
  plans: Map<string, TransformationPlan>;
  runs: Map<string, StoredRun>;
  queries: Map<string, GeneratedQuery>;
}

export class NotFoundError extends Error {
  readonly status = 404;
}

const globalForDb = globalThis as typeof globalThis & { __refineryDb?: Database };

export function db(): Database {
  if (!globalForDb.__refineryDb) {
    globalForDb.__refineryDb = { datasets: new Map(), plans: new Map(), runs: new Map(), queries: new Map() };
    seedDatabase();
  }
  return globalForDb.__refineryDb;
}

interface InsertDatasetInput {
  name: string;
  fileName: string;
  format: DatasetFormat;
  source: DatasetSource;
  columns: string[];
  rows: DatasetRow[];
  sizeBytes?: number;
  parentId?: string;
  sheetName?: string;
  delimiter?: string;
  createdAt?: Date;
}

export function insertDataset(input: InsertDatasetInput): StoredDataset {
  const id = createId('ds');
  const createdAt = (input.createdAt ?? new Date()).toISOString();
  const columns = inferColumns(input.rows, input.columns);
  const sizeBytes =
    input.sizeBytes ?? new TextEncoder().encode(toDelimited(input.columns, input.rows, input.delimiter ?? ',')).length;

  const stored: StoredDataset = {
    meta: {
      id,
      name: input.name,
      fileName: input.fileName,
      format: input.format,
      source: input.source,
      rowCount: input.rows.length,
      columnCount: columns.length,
      sizeBytes,
      createdAt,
      updatedAt: createdAt,
      parentId: input.parentId,
      sheetName: input.sheetName,
      encoding: 'UTF-8',
      delimiter: input.delimiter,
      columns,
    },
    rows: input.rows,
  };
  db().datasets.set(id, stored);
  return stored;
}

export function toSummary({ columns: _columns, ...summary }: Dataset): DatasetSummary {
  return summary;
}

export function listDatasets(): DatasetSummary[] {
  return [...db().datasets.values()]
    .map((stored) => toSummary(stored.meta))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getDataset(id: string): StoredDataset | undefined {
  return db().datasets.get(id);
}

export function requireDataset(id: string): StoredDataset {
  const stored = getDataset(id);
  if (!stored) throw new NotFoundError(`Dataset ${id} was not found.`);
  return stored;
}

export function deleteDataset(id: string) {
  requireDataset(id);
  db().datasets.delete(id);
}

export function getQualityReport(id: string): DataQualityReport {
  const stored = requireDataset(id);
  stored.report ??= buildQualityReport(stored.meta, stored.rows, stored.meta.columns);
  return stored.report;
}

/** SQL-safe table identifier for a dataset. */
export function tableName(dataset: DatasetSummary) {
  return dataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'dataset';
}

function seedDatabase() {
  const now = Date.now();
  const hours = (h: number) => new Date(now - h * 3_600_000);

  const customerRows = generateCustomers();
  insertDataset({
    name: 'customers_2026',
    fileName: 'customers_2026.csv',
    format: 'csv',
    source: 'sample',
    columns: Object.keys(customerRows[0]),
    rows: customerRows,
    delimiter: ',',
    createdAt: hours(3),
  });

  const salesRows = generateSalesOrders();
  insertDataset({
    name: 'sales_orders_2026',
    fileName: 'sales_orders_2026.xlsx',
    format: 'xlsx',
    source: 'sample',
    columns: Object.keys(salesRows[0]),
    rows: salesRows,
    sheetName: 'Orders',
    createdAt: hours(28),
  });

  const inventoryRows = generateInventory();
  insertDataset({
    name: 'inventory_snapshot',
    fileName: 'inventory_snapshot.tsv',
    format: 'tsv',
    source: 'sample',
    columns: Object.keys(inventoryRows[0]),
    rows: inventoryRows,
    delimiter: '\t',
    createdAt: hours(24 * 9),
  });
}
