import 'server-only';
import { createId } from '@/lib/utils';
import type { CellValue, DataQualityReport, Dataset, DatasetColumn, DatasetRow } from '@/types/dataset';
import type { TransformationPlan, TransformationStep } from '@/types/workflow';
import {
  COUNTRY_CODES,
  countDuplicates,
  isCountryColumn,
  isMissing,
  median,
  outlierFences,
  parseDate,
  toNumber,
} from './profiling';

export type PlanFocus = 'missing' | 'outliers' | 'full';

const REQUIRED_COLUMN = /(^id$|_id$|^sku$|email)/i;

function isRequired(column: DatasetColumn) {
  return REQUIRED_COLUMN.test(column.name);
}

export function buildPlan(dataset: Dataset, report: DataQualityReport, focus: PlanFocus = 'full'): TransformationPlan {
  const steps: TransformationStep[] = [];
  const add = (step: Omit<TransformationStep, 'id'>) => steps.push({ id: createId('step', 8), ...step });
  const byMetric = (metric: string) => report.issues.filter((issue) => issue.metric === metric);

  const nullable = dataset.columns.filter((column) => column.nullCount > 0);
  const required = nullable.filter(isRequired);
  const imputable = nullable.filter((column) => !isRequired(column));
  const stringColumns = dataset.columns.filter((column) => ['string', 'category', 'email'].includes(column.type));

  if (focus === 'full' && stringColumns.length > 0) {
    add({
      operation: 'trim_whitespace',
      title: 'Trim Whitespace',
      description: 'Strip leading and trailing whitespace from text fields.',
      columns: stringColumns.map((column) => column.name),
    });
  }

  const duplicates = report.metrics.find((metric) => metric.key === 'duplicates')?.count ?? 0;
  if (duplicates > 0 && focus !== 'outliers') {
    add({
      operation: 'deduplicate',
      title: 'Remove Duplicate Rows',
      description: 'Drop rows that are identical across every column, keeping the first occurrence.',
      columns: [],
      impact: `−${duplicates.toLocaleString()} rows`,
    });
  }

  if (required.length > 0 && focus !== 'outliers') {
    const affected = required.reduce((sum, column) => sum + column.nullCount, 0);
    add({
      operation: 'drop_null_rows',
      title: 'Remove Null Values',
      description: `Drop rows missing required fields (${required.map((column) => column.name).join(', ')}).`,
      columns: required.map((column) => column.name),
      impact: `≈ −${affected.toLocaleString()} rows`,
    });
  }

  if (imputable.length > 0 && focus !== 'outliers') {
    add({
      operation: 'fill_missing',
      title: 'Impute Missing Values',
      description: 'Fill numeric gaps with the column median and text gaps with "Unknown".',
      columns: imputable.map((column) => column.name),
      impact: `${imputable.reduce((sum, column) => sum + column.nullCount, 0).toLocaleString()} cells`,
    });
  }

  const countryColumns = dataset.columns.filter((column) => isCountryColumn(column.name));
  const countryIssues = byMetric('typeMismatches').filter((issue) => isCountryColumn(issue.column));
  if (countryColumns.length > 0 && countryIssues.length > 0 && focus === 'full') {
    add({
      operation: 'standardize_country',
      title: 'Standardize Country Codes',
      description: 'Map country names and variants (e.g. "USA", "United Kingdom") to ISO 3166-1 alpha-2 codes.',
      columns: countryColumns.map((column) => column.name),
      impact: `${countryIssues.reduce((sum, issue) => sum + issue.count, 0).toLocaleString()} values`,
    });
  }

  const dateIssues = byMetric('typeMismatches').filter((issue) =>
    dataset.columns.some((column) => column.name === issue.column && column.type === 'date'),
  );
  if (dateIssues.length > 0 && focus === 'full') {
    add({
      operation: 'normalize_dates',
      title: 'Normalize Dates',
      description: 'Parse mixed formats (MM/DD/YYYY, "14 Mar 2025") into ISO-8601 dates.',
      columns: dateIssues.map((issue) => issue.column),
      impact: `${dateIssues.reduce((sum, issue) => sum + issue.count, 0).toLocaleString()} values`,
    });
  }

  const castIssues = byMetric('typeMismatches').filter((issue) =>
    dataset.columns.some(
      (column) => column.name === issue.column && ['boolean', 'integer', 'decimal'].includes(column.type),
    ),
  );
  if (castIssues.length > 0 && focus !== 'outliers') {
    add({
      operation: 'cast_types',
      title: 'Cast Column Types',
      description: 'Coerce booleans ("yes", "1") and numerics ("n/a" → null) to their declared types.',
      columns: castIssues.map((issue) => issue.column),
      impact: `${castIssues.reduce((sum, issue) => sum + issue.count, 0).toLocaleString()} values`,
    });
  }

  const categoryColumns = dataset.columns.filter((column) => column.type === 'category' && !isCountryColumn(column.name));
  if (categoryColumns.length > 0 && focus === 'full') {
    add({
      operation: 'normalize_case',
      title: 'Normalize Category Labels',
      description: 'Title-case categorical values so "gold" and "Gold" collapse into one label.',
      columns: categoryColumns.map((column) => column.name),
    });
  }

  const outlierIssues = byMetric('outliers');
  if (outlierIssues.length > 0 && focus !== 'missing') {
    add({
      operation: 'cap_outliers',
      title: 'Cap Extreme Outliers',
      description: 'Winsorize values beyond 3×IQR to the column’s 1st/99th percentile.',
      columns: outlierIssues.map((issue) => issue.column),
      impact: `${outlierIssues.reduce((sum, issue) => sum + issue.count, 0).toLocaleString()} values`,
    });
  }

  add({
    operation: 'write_output',
    title: 'Generate Clean Dataset',
    description: `Write the result to ${dataset.name}_clean.csv and register it as a new dataset.`,
    columns: [],
  });

  const titles: Record<PlanFocus, string> = {
    missing: 'Missing value cleanup',
    outliers: 'Outlier treatment',
    full: 'Clean & standardize',
  };

  return {
    id: createId('plan'),
    datasetId: dataset.id,
    datasetName: dataset.name,
    title: `${titles[focus]} · ${dataset.name}`,
    steps,
    createdAt: new Date().toISOString(),
  };
}

function titleCase(value: string) {
  return value.toLowerCase().replace(/(^|[\s_-])(\p{L})/gu, (match) => match.toUpperCase());
}

function toBoolean(value: CellValue): CellValue {
  if (typeof value === 'boolean' || value === null) return value;
  const text = String(value).trim().toLowerCase();
  if (['true', 'yes', 'y', '1'].includes(text)) return true;
  if (['false', 'no', 'n', '0'].includes(text)) return false;
  return null;
}

/** Executes a plan against rows and returns the transformed table. */
export function applyPlan(dataset: Dataset, sourceRows: DatasetRow[], plan: TransformationPlan) {
  let rows = sourceRows.map((row) => ({ ...row }));
  const names = dataset.columns.map((column) => column.name);
  const columnByName = new Map(dataset.columns.map((column) => [column.name, column]));

  for (const step of plan.steps) {
    switch (step.operation) {
      case 'trim_whitespace':
        for (const row of rows) {
          for (const name of step.columns) {
            const value = row[name];
            if (typeof value === 'string') row[name] = value.trim();
          }
        }
        break;

      case 'deduplicate': {
        const seen = new Set<string>();
        rows = rows.filter((row) => {
          const key = names.map((name) => String(row[name] ?? '∅')).join('␟');
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        break;
      }

      case 'drop_null_rows':
        rows = rows.filter((row) => step.columns.every((name) => !isMissing(row[name])));
        break;

      case 'fill_missing':
        for (const name of step.columns) {
          const column = columnByName.get(name);
          const numeric = column && (column.type === 'integer' || column.type === 'decimal');
          const fill: CellValue = numeric ? (median(rows, name) ?? 0) : column?.type === 'boolean' ? false : 'Unknown';
          for (const row of rows) if (isMissing(row[name])) row[name] = fill;
        }
        break;

      case 'standardize_country':
        for (const row of rows) {
          for (const name of step.columns) {
            const value = row[name];
            if (typeof value !== 'string') continue;
            row[name] = COUNTRY_CODES[value.trim().toLowerCase()] ?? value.trim().toUpperCase();
          }
        }
        break;

      case 'normalize_dates':
        for (const row of rows) {
          for (const name of step.columns) {
            const parsed = parseDate(row[name]);
            if (parsed) row[name] = parsed.toISOString().slice(0, 10);
          }
        }
        break;

      case 'cast_types':
        for (const name of step.columns) {
          const column = columnByName.get(name);
          for (const row of rows) {
            if (column?.type === 'boolean') row[name] = toBoolean(row[name]);
            else if (column?.type === 'integer' || column?.type === 'decimal') {
              const numeric = toNumber(row[name]);
              row[name] = numeric === null ? null : column.type === 'integer' ? Math.round(numeric) : numeric;
            }
          }
        }
        break;

      case 'normalize_case':
        for (const row of rows) {
          for (const name of step.columns) {
            const value = row[name];
            if (typeof value === 'string') row[name] = titleCase(value);
          }
        }
        break;

      case 'cap_outliers':
        for (const name of step.columns) {
          const fences = outlierFences(rows, name);
          if (!fences) continue;
          for (const row of rows) {
            const numeric = toNumber(row[name]);
            if (numeric === null) continue;
            if (numeric > fences.upper) row[name] = Math.round(fences.p99 * 100) / 100;
            else if (numeric < fences.lower) row[name] = Math.round(fences.p01 * 100) / 100;
          }
        }
        break;

      case 'write_output':
        break;
    }
  }

  return { columns: names, rows, removedDuplicates: countDuplicates(sourceRows, names) };
}
