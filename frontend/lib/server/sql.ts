import 'server-only';
import { createId } from '@/lib/utils';
import type { CellValue, Dataset, DatasetColumn, DatasetRow } from '@/types/dataset';
import type { Aggregate, GeneratedQuery, QueryResult, QuerySpec } from '@/types/sql';
import { db, tableName } from './db';
import { inferColumns, isMissing, outlierFences, toNumber } from './profiling';

const isNumeric = (column: DatasetColumn) => column.type === 'integer' || column.type === 'decimal';
const isGroupable = (column: DatasetColumn) => column.type === 'category' || column.type === 'boolean';

function quoteIdent(name: string) {
  return /^[a-z_][a-z0-9_]*$/.test(name) ? name : `"${name.replace(/"/g, '""')}"`;
}

function snake(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

const AGGREGATE_LABEL: Record<Aggregate, string> = { sum: 'Total', avg: 'Average', min: 'Minimum', max: 'Maximum', count: 'Count of' };

function words(name: string) {
  return name.toLowerCase().replace(/[_-]+/g, ' ');
}

/** Columns mentioned in the question, in the order they appear. */
function mentionedColumns(question: string, columns: DatasetColumn[]) {
  const text = question.toLowerCase();
  return columns
    .map((column) => {
      const candidates = [words(column.name), column.name.toLowerCase()];
      // Allow singular/plural and the last word of multi-word names ("value" → lifetime_value).
      const parts = words(column.name).split(' ');
      if (parts.length > 1) candidates.push(parts[parts.length - 1]);
      const index = Math.min(
        ...candidates.map((candidate) => {
          const match = text.search(new RegExp(`\\b${candidate.replace(/s$/, '')}s?\\b`));
          return match === -1 ? Infinity : match;
        }),
      );
      return { column, index };
    })
    .filter((entry) => Number.isFinite(entry.index))
    .sort((a, b) => a.index - b.index)
    .map((entry) => entry.column);
}

function detectAggregate(text: string): Aggregate | null {
  if (/\b(average|avg|mean)\b/.test(text)) return 'avg';
  if (/\b(total|sum)\b/.test(text)) return 'sum';
  if (/\b(how many|count|number of)\b/.test(text)) return 'count';
  if (/\b(minimum|min)\b/.test(text)) return 'min';
  if (/\b(maximum|max)\b/.test(text)) return 'max';
  return null;
}

export function renderSql(spec: QuerySpec) {
  const selectList = [
    ...spec.select.map(quoteIdent),
    ...spec.aggregates.map(
      (aggregate) =>
        `${aggregate.fn.toUpperCase()}(${aggregate.column === '*' ? '*' : quoteIdent(aggregate.column)}) AS ${aggregate.alias}`,
    ),
  ];
  const lines = [`SELECT`, selectList.map((item) => `  ${item}`).join(',\n'), `FROM ${spec.table}`];

  if (spec.where.length > 0) {
    const clauses = spec.where.map((condition) => {
      const column = quoteIdent(condition.column);
      const literal = typeof condition.value === 'number' ? condition.value : `'${String(condition.value).replace(/'/g, "''")}'`;
      switch (condition.op) {
        case 'is_null':
          return `${column} IS NULL`;
        case 'is_not_null':
          return `${column} IS NOT NULL`;
        case 'eq':
          return `${column} = ${literal}`;
        case 'neq':
          return `${column} <> ${literal}`;
        case 'gt':
          return `${column} > ${literal}`;
        case 'lt':
          return `${column} < ${literal}`;
      }
    });
    lines.push(`WHERE ${clauses.join('\n  AND ')}`);
  }
  if (spec.groupBy.length > 0) lines.push(`GROUP BY ${spec.groupBy.map(quoteIdent).join(', ')}`);
  if (spec.orderBy) {
    const isAlias = spec.aggregates.some((aggregate) => aggregate.alias === spec.orderBy!.column);
    lines.push(`ORDER BY ${isAlias ? spec.orderBy.column : quoteIdent(spec.orderBy.column)} ${spec.orderBy.direction.toUpperCase()}`);
  }
  if (spec.limit) lines.push(`LIMIT ${spec.limit}`);
  return `${lines.join('\n')};`;
}

export function generateQuery(question: string, dataset: Dataset, rows: DatasetRow[]): GeneratedQuery {
  const text = question.toLowerCase();
  const table = tableName(dataset);
  const numeric = dataset.columns.filter(isNumeric);
  const groupable = dataset.columns.filter(isGroupable);
  const mentioned = mentionedColumns(question, dataset.columns);
  const mentionedNumeric = mentioned.filter(isNumeric);
  const limitMatch = text.match(/\btop\s+(\d{1,4})\b/) ?? text.match(/\blimit\s+(\d{1,4})\b/);
  const limit = limitMatch ? Number(limitMatch[1]) : undefined;

  // The widest-ranging numeric column is usually the "interesting" metric.
  const primaryMetric =
    mentionedNumeric[0] ??
    [...numeric].sort((a, b) => (b.stats?.max ?? 0) - (a.stats?.max ?? 0))[0];

  const spec: QuerySpec = { table, select: [], aggregates: [], where: [], groupBy: [] };
  let title: string;

  const groupMatch = text.match(/\b(?:by|per|for each|group by)\s+([a-z_ ]+)/);
  const groupColumn =
    mentioned.find((column) => isGroupable(column) && groupMatch?.[1].includes(words(column.name).split(' ')[0])) ??
    (groupMatch ? mentioned.find(isGroupable) : undefined);
  const aggregate = detectAggregate(text);

  if (/\b(missing|null|empty|blank)\b/.test(text)) {
    const target = mentioned[0] ?? [...dataset.columns].sort((a, b) => b.nullCount - a.nullCount)[0];
    spec.where = [{ column: target.name, op: 'is_null' }];
    if (aggregate === 'count') {
      spec.aggregates = [{ fn: 'count', column: '*', alias: 'missing_rows' }];
      title = `Count of rows missing ${target.name}`;
    } else {
      spec.select = dataset.columns.slice(0, 6).map((column) => column.name);
      if (!spec.select.includes(target.name)) spec.select.push(target.name);
      spec.limit = limit ?? 100;
      title = `Rows with missing ${target.name}`;
    }
  } else if (/\b(outlier|anomal|extreme|unusual)/.test(text) && primaryMetric) {
    const fences = outlierFences(rows, primaryMetric.name);
    const threshold = Math.round((fences?.upper ?? primaryMetric.stats?.max ?? 0) * 100) / 100;
    spec.select = [dataset.columns[0].name, ...mentioned.filter((column) => !isNumeric(column)).map((c) => c.name), primaryMetric.name]
      .filter((name, index, all) => all.indexOf(name) === index);
    spec.where = [{ column: primaryMetric.name, op: 'gt', value: threshold }];
    spec.orderBy = { column: primaryMetric.name, direction: 'desc' };
    spec.limit = limit ?? 50;
    title = `Extreme ${primaryMetric.name} values`;
  } else if (groupColumn || (aggregate && aggregate !== 'max' && aggregate !== 'min' && groupable.length > 0 && groupMatch)) {
    const group = groupColumn ?? groupable[0];
    const fn: Aggregate = aggregate ?? (primaryMetric ? 'sum' : 'count');
    spec.select = [group.name];
    if (fn === 'count' || !primaryMetric) {
      spec.aggregates = [{ fn: 'count', column: '*', alias: 'row_count' }];
    } else {
      const alias = `${fn === 'sum' ? 'total' : fn}_${snake(primaryMetric.name)}`;
      spec.aggregates = [
        { fn, column: primaryMetric.name, alias },
        { fn: 'count', column: '*', alias: 'row_count' },
      ];
    }
    spec.groupBy = [group.name];
    spec.orderBy = { column: spec.aggregates[0].alias, direction: 'desc' };
    spec.limit = limit;
    title = `${fn === 'count' || !primaryMetric ? 'Row count' : `${AGGREGATE_LABEL[fn]} ${primaryMetric.name}`} by ${group.name}`;
  } else if (aggregate && aggregate !== 'max' && aggregate !== 'min') {
    const target = aggregate === 'count' ? null : primaryMetric;
    spec.aggregates = target
      ? [{ fn: aggregate, column: target.name, alias: `${aggregate === 'sum' ? 'total' : aggregate}_${snake(target.name)}` }]
      : [{ fn: 'count', column: '*', alias: 'row_count' }];
    title = target ? `${AGGREGATE_LABEL[aggregate]} ${target.name}` : 'Total row count';
  } else {
    const direction = /\b(lowest|smallest|bottom|least|min)\b/.test(text) ? 'asc' : 'desc';
    const identity = dataset.columns.filter((column) => !isNumeric(column)).slice(0, 3).map((column) => column.name);
    spec.select = [...new Set([...identity, ...mentioned.map((column) => column.name), primaryMetric?.name].filter(Boolean) as string[])];
    if (primaryMetric) {
      spec.where = [{ column: primaryMetric.name, op: 'is_not_null' }];
      spec.orderBy = { column: primaryMetric.name, direction };
    }
    spec.limit = limit ?? 10;
    title = primaryMetric
      ? `${direction === 'desc' ? 'Top' : 'Bottom'} ${spec.limit} by ${primaryMetric.name}`
      : `First ${spec.limit} rows`;
  }

  if (spec.select.length === 0 && spec.aggregates.length === 0) spec.select = ['*'];

  const query: GeneratedQuery = {
    id: createId('sql'),
    datasetId: dataset.id,
    title,
    sql: renderSql(spec),
    dialect: 'postgresql',
    spec,
  };
  db().queries.set(query.id, query);
  return query;
}

function matches(value: CellValue, op: QuerySpec['where'][number]['op'], expected?: string | number) {
  switch (op) {
    case 'is_null':
      return isMissing(value);
    case 'is_not_null':
      return !isMissing(value);
    case 'eq':
      return String(value) === String(expected);
    case 'neq':
      return String(value) !== String(expected);
    case 'gt': {
      const numeric = toNumber(value);
      return numeric !== null && numeric > Number(expected);
    }
    case 'lt': {
      const numeric = toNumber(value);
      return numeric !== null && numeric < Number(expected);
    }
  }
}

function compare(a: CellValue, b: CellValue) {
  const na = toNumber(a);
  const nb = toNumber(b);
  if (na !== null && nb !== null) return na - nb;
  if (a === null) return 1;
  if (b === null) return -1;
  return String(a).localeCompare(String(b));
}

/** Evaluates a query spec against in-memory rows (the mock "warehouse"). */
export function executeQuery(query: GeneratedQuery, rows: DatasetRow[]): QueryResult {
  const started = performance.now();
  const { spec } = query;
  const working = rows.filter((row) => spec.where.every((condition) => matches(row[condition.column], condition.op, condition.value)));
  let output: DatasetRow[];

  if (spec.aggregates.length > 0) {
    const groups = new Map<string, DatasetRow[]>();
    for (const row of working) {
      const key = spec.groupBy.map((column) => String(row[column] ?? '∅')).join('␟');
      const bucket = groups.get(key);
      if (bucket) bucket.push(row);
      else groups.set(key, [row]);
    }
    if (groups.size === 0 && spec.groupBy.length === 0) groups.set('', []);
    output = [...groups.values()].map((bucket) => {
      const result: DatasetRow = {};
      for (const column of spec.groupBy) result[column] = bucket[0]?.[column] ?? null;
      for (const aggregate of spec.aggregates) {
        const values = aggregate.column === '*' ? [] : bucket.map((row) => toNumber(row[aggregate.column])).filter((v): v is number => v !== null);
        let value: number | null;
        switch (aggregate.fn) {
          case 'count':
            value = aggregate.column === '*' ? bucket.length : values.length;
            break;
          case 'sum':
            value = values.reduce((sum, v) => sum + v, 0);
            break;
          case 'avg':
            value = values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
            break;
          case 'min':
            value = values.length ? Math.min(...values) : null;
            break;
          case 'max':
            value = values.length ? Math.max(...values) : null;
            break;
        }
        result[aggregate.alias] = value === null ? null : Math.round(value * 100) / 100;
      }
      return result;
    });
  } else {
    const columns = spec.select.includes('*') ? Object.keys(rows[0] ?? {}) : spec.select;
    output = working.map((row) => Object.fromEntries(columns.map((column) => [column, row[column] ?? null])));
  }

  if (spec.orderBy) {
    const { column, direction } = spec.orderBy;
    output.sort((a, b) => compare(a[column], b[column]) * (direction === 'desc' ? -1 : 1));
  }
  if (spec.limit) output = output.slice(0, spec.limit);
  const rowCount = output.length;

  const columnNames = output.length > 0 ? Object.keys(output[0]) : [...spec.select, ...spec.aggregates.map((a) => a.alias)];
  return {
    queryId: query.id,
    columns: inferColumns(output, columnNames),
    rows: output.slice(0, 500),
    rowCount,
    durationMs: Math.max(1, Math.round(performance.now() - started)),
  };
}
