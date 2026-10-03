import 'server-only';
import type {
  CellValue,
  ColumnIssue,
  ColumnType,
  DataQualityReport,
  DatasetColumn,
  DatasetRow,
  IssueSeverity,
  QualityMetric,
  QualityMetricKey,
} from '@/types/dataset';

type ValueKind = 'boolean' | 'integer' | 'decimal' | 'date' | 'email' | 'string';

const BOOLEAN_WORDS = new Set(['true', 'false', 'yes', 'no', 'y', 'n']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:[T ][\d:.]+Z?)?$/;
const US_DATE = /^\d{1,2}\/\d{1,2}\/\d{4}$/;
const LONG_DATE = /^\d{1,2} [A-Za-z]{3,9} \d{4}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NUMERIC_NAME = /(qty|quantity|price|amount|revenue|cost|value|total|on_hand)/i;

export const COUNTRY_CODES: Record<string, string> = {
  us: 'US', usa: 'US', 'u.s.': 'US', 'u.s.a.': 'US', 'united states': 'US', 'united states of america': 'US',
  gb: 'GB', uk: 'GB', 'united kingdom': 'GB', 'great britain': 'GB', england: 'GB',
  de: 'DE', germany: 'DE', deutschland: 'DE',
  fr: 'FR', france: 'FR',
  in: 'IN', india: 'IN',
  br: 'BR', brazil: 'BR', brasil: 'BR',
  jp: 'JP', japan: 'JP',
  ca: 'CA', canada: 'CA',
  au: 'AU', australia: 'AU',
  ng: 'NG', nigeria: 'NG',
  es: 'ES', spain: 'ES',
  cn: 'CN', china: 'CN',
  sg: 'SG', singapore: 'SG',
  mx: 'MX', mexico: 'MX',
};

export function isMissing(value: CellValue | undefined): value is null | undefined {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' || trimmed.toLowerCase() === 'null';
  }
  return false;
}

export function kindOf(value: CellValue): ValueKind {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'decimal';
  const text = String(value).trim();
  if (BOOLEAN_WORDS.has(text.toLowerCase())) return 'boolean';
  if (/^-?\d+$/.test(text)) return 'integer';
  if (/^-?\d*\.\d+$/.test(text)) return 'decimal';
  if (ISO_DATE.test(text) || US_DATE.test(text) || LONG_DATE.test(text)) return 'date';
  if (EMAIL.test(text)) return 'email';
  return 'string';
}

export function toNumber(value: CellValue): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.replace(/[,$\s]/g, ''));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function parseDate(value: CellValue): Date | null {
  if (value === null || typeof value === 'boolean') return null;
  const text = String(value).trim();
  if (US_DATE.test(text)) {
    const [month, day, year] = text.split('/').map(Number);
    return new Date(Date.UTC(year, month - 1, day));
  }
  if (ISO_DATE.test(text) || LONG_DATE.test(text)) {
    const parsed = new Date(ISO_DATE.test(text) ? text : `${text} UTC`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function conformsTo(type: ColumnType, kind: ValueKind): boolean {
  switch (type) {
    case 'integer':
      return kind === 'integer';
    case 'decimal':
      return kind === 'integer' || kind === 'decimal';
    case 'boolean':
      return kind === 'boolean';
    case 'date':
      return kind === 'date';
    case 'email':
      return kind === 'email' || kind === 'string';
    default:
      return true;
  }
}

function resolveType(counts: Map<ValueKind, number>, total: number, uniqueCount: number, rowCount: number): ColumnType {
  if (total === 0) return 'string';
  const get = (kind: ValueKind) => counts.get(kind) ?? 0;
  const numeric = get('integer') + get('decimal');
  if (get('boolean') / total >= 0.8) return 'boolean';
  if (numeric / total >= 0.8) return get('decimal') > 0 ? 'decimal' : 'integer';
  if (get('date') / total >= 0.8) return 'date';
  if (get('email') / total >= 0.6) return 'email';
  const categoryLimit = Math.max(12, Math.round(rowCount * 0.02));
  if (rowCount >= 20 && uniqueCount <= categoryLimit) return 'category';
  return 'string';
}

export function inferColumns(rows: DatasetRow[], names: string[]): DatasetColumn[] {
  return names.map((name) => {
    const kinds = new Map<ValueKind, number>();
    const unique = new Set<string>();
    const samples: string[] = [];
    let nullCount = 0;
    let nonNull = 0;
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    let numericCount = 0;

    for (const row of rows) {
      const value = row[name];
      if (isMissing(value)) {
        nullCount += 1;
        continue;
      }
      nonNull += 1;
      const kind = kindOf(value);
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      const text = String(value);
      if (unique.size < 50_000) unique.add(text);
      if (samples.length < 5 && !samples.includes(text)) samples.push(text);
      if (kind === 'integer' || kind === 'decimal') {
        const numeric = toNumber(value);
        if (numeric !== null) {
          min = Math.min(min, numeric);
          max = Math.max(max, numeric);
          sum += numeric;
          numericCount += 1;
        }
      }
    }

    const type = resolveType(kinds, nonNull, unique.size, rows.length);
    const column: DatasetColumn = {
      name,
      type,
      nullable: nullCount > 0,
      nullCount,
      uniqueCount: unique.size,
      sampleValues: samples,
    };
    if ((type === 'integer' || type === 'decimal') && numericCount > 0) {
      column.stats = { min, max, mean: Math.round((sum / numericCount) * 100) / 100 };
    }
    return column;
  });
}

function quantile(sorted: number[], q: number) {
  if (sorted.length === 0) return 0;
  const position = (sorted.length - 1) * q;
  const base = Math.floor(position);
  const rest = position - base;
  const next = sorted[base + 1];
  return next === undefined ? sorted[base] : sorted[base] + rest * (next - sorted[base]);
}

/** Extreme-outlier fences (3×IQR) for a numeric column. */
export function outlierFences(rows: DatasetRow[], column: string) {
  const values = rows
    .map((row) => toNumber(row[column]))
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b);
  if (values.length < 8) return null;
  const q1 = quantile(values, 0.25);
  const q3 = quantile(values, 0.75);
  const iqr = q3 - q1;
  return {
    lower: q1 - 3 * iqr,
    upper: q3 + 3 * iqr,
    median: quantile(values, 0.5),
    p99: quantile(values, 0.99),
    p01: quantile(values, 0.01),
  };
}

export function median(rows: DatasetRow[], column: string) {
  return outlierFences(rows, column)?.median ?? null;
}

function severityFor(ratio: number, count: number): IssueSeverity {
  if (count === 0) return 'low';
  if (ratio > 0.05) return 'high';
  if (ratio > 0.01) return 'medium';
  return 'low';
}

function rowKey(row: DatasetRow, names: string[]) {
  return names.map((name) => String(row[name] ?? '∅')).join('␟');
}

export function countDuplicates(rows: DatasetRow[], names: string[]) {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const row of rows) {
    const key = rowKey(row, names);
    if (seen.has(key)) duplicates += 1;
    else seen.add(key);
  }
  return duplicates;
}

export function isCountryColumn(name: string) {
  return /country/i.test(name);
}

export function buildQualityReport(
  dataset: { id: string; name: string },
  rows: DatasetRow[],
  columns: DatasetColumn[],
): DataQualityReport {
  const names = columns.map((column) => column.name);
  const rowCount = rows.length;
  const cellCount = Math.max(1, rowCount * columns.length);
  const issues: ColumnIssue[] = [];
  const invalidRows = new Set<number>();
  let missing = 0;
  let mismatches = 0;
  let outliers = 0;

  for (const column of columns) {
    missing += column.nullCount;
    if (column.nullCount > 0) {
      issues.push({
        column: column.name,
        metric: 'missingValues',
        count: column.nullCount,
        detail: `${((column.nullCount / Math.max(1, rowCount)) * 100).toFixed(1)}% of rows are empty`,
        examples: [],
      });
    }

    const mismatchExamples = new Set<string>();
    let columnMismatches = 0;
    let nonIsoDates = 0;
    let nonStandardCountries = 0;
    const countryExamples = new Set<string>();
    const invalidExamples = new Set<string>();
    let columnInvalid = 0;

    rows.forEach((row, index) => {
      const value = row[column.name];
      if (isMissing(value)) return;
      const kind = kindOf(value);
      if (!conformsTo(column.type, kind)) {
        columnMismatches += 1;
        if (mismatchExamples.size < 3) mismatchExamples.add(String(value));
      } else if (column.type === 'boolean' && typeof value !== 'boolean' && !/^(true|false)$/i.test(String(value))) {
        columnMismatches += 1;
        if (mismatchExamples.size < 3) mismatchExamples.add(String(value));
      }
      if (column.type === 'date' && !ISO_DATE.test(String(value).trim())) nonIsoDates += 1;
      if (column.type === 'email' && !EMAIL.test(String(value))) {
        columnInvalid += 1;
        invalidRows.add(index);
        if (invalidExamples.size < 3) invalidExamples.add(String(value));
      }
      if (NUMERIC_NAME.test(column.name) && (column.type === 'integer' || column.type === 'decimal')) {
        const numeric = toNumber(value);
        if (numeric !== null && numeric < 0) {
          columnInvalid += 1;
          invalidRows.add(index);
          if (invalidExamples.size < 3) invalidExamples.add(String(value));
        }
      }
      if (isCountryColumn(column.name)) {
        const text = String(value).trim();
        if (!/^[A-Z]{2}$/.test(text)) {
          nonStandardCountries += 1;
          if (countryExamples.size < 4) countryExamples.add(text);
        }
      }
    });

    if (columnMismatches > 0) {
      mismatches += columnMismatches;
      issues.push({
        column: column.name,
        metric: 'typeMismatches',
        count: columnMismatches,
        detail: `Values don't match the inferred ${column.type} type`,
        examples: [...mismatchExamples],
      });
    }
    if (nonIsoDates > 0) {
      mismatches += nonIsoDates;
      issues.push({
        column: column.name,
        metric: 'typeMismatches',
        count: nonIsoDates,
        detail: 'Mixed date formats (non ISO-8601)',
        examples: column.sampleValues.filter((sample) => !ISO_DATE.test(sample)).slice(0, 3),
      });
    }
    if (nonStandardCountries > 0) {
      mismatches += nonStandardCountries;
      issues.push({
        column: column.name,
        metric: 'typeMismatches',
        count: nonStandardCountries,
        detail: 'Country names instead of ISO 3166 codes',
        examples: [...countryExamples],
      });
    }
    if (columnInvalid > 0) {
      issues.push({
        column: column.name,
        metric: 'invalidRecords',
        count: columnInvalid,
        detail: column.type === 'email' ? 'Malformed email addresses' : 'Negative values in a quantity/amount field',
        examples: [...invalidExamples],
      });
    }

    if (column.type === 'integer' || column.type === 'decimal') {
      const fences = outlierFences(rows, column.name);
      if (fences && fences.upper > fences.lower) {
        const flagged = rows
          .map((row) => toNumber(row[column.name]))
          .filter((value): value is number => value !== null && (value > fences.upper || value < fences.lower));
        if (flagged.length > 0) {
          outliers += flagged.length;
          issues.push({
            column: column.name,
            metric: 'outliers',
            count: flagged.length,
            detail: `Beyond 3×IQR (median ${fences.median.toLocaleString('en-US', { maximumFractionDigits: 2 })})`,
            examples: flagged
              .sort((a, b) => b - a)
              .slice(0, 3)
              .map((value) => value.toLocaleString('en-US', { maximumFractionDigits: 2 })),
          });
        }
      }
    }
  }

  const duplicates = countDuplicates(rows, names);
  if (duplicates > 0) {
    issues.push({
      column: '*',
      metric: 'duplicates',
      count: duplicates,
      detail: 'Rows identical across every column',
      examples: [],
    });
  }

  const safeRows = Math.max(1, rowCount);
  const metric = (key: QualityMetricKey, label: string, count: number, ratio: number, description: string): QualityMetric => ({
    key,
    label,
    count,
    ratio,
    severity: severityFor(ratio, count),
    description,
  });

  const metrics: QualityMetric[] = [
    metric('missingValues', 'Missing Values', missing, missing / cellCount, 'Empty or null cells'),
    metric('duplicates', 'Duplicates', duplicates, duplicates / safeRows, 'Exact duplicate rows'),
    metric('invalidRecords', 'Invalid Records', invalidRows.size, invalidRows.size / safeRows, 'Rows failing validation rules'),
    metric('typeMismatches', 'Type Mismatches', mismatches, mismatches / cellCount, 'Values off-type or off-format'),
    metric('outliers', 'Outliers', outliers, outliers / safeRows, 'Extreme numeric values (3×IQR)'),
  ];

  const penalty =
    (missing / cellCount) * 100 * 1.6 +
    (duplicates / safeRows) * 100 * 1.5 +
    (invalidRows.size / safeRows) * 100 * 1.2 +
    (mismatches / cellCount) * 100 * 1.4 +
    (outliers / safeRows) * 100 * 0.6;

  const severityRank: Record<QualityMetricKey, number> = {
    duplicates: 0,
    invalidRecords: 1,
    missingValues: 2,
    typeMismatches: 3,
    outliers: 4,
  };

  return {
    datasetId: dataset.id,
    datasetName: dataset.name,
    rowCount,
    columnCount: columns.length,
    score: Math.max(0, Math.min(100, Math.round(100 - penalty))),
    metrics,
    issues: issues.sort((a, b) => severityRank[a.metric] - severityRank[b.metric] || b.count - a.count),
    generatedAt: new Date().toISOString(),
  };
}
