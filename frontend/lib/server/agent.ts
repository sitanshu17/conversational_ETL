import 'server-only';
import { createUIMessageStream, type InferUIMessageChunk, type UIMessageStreamWriter } from 'ai';
import { formatBytes, formatNumber, formatPercent } from '@/lib/format';
import { createId, sleep } from '@/lib/utils';
import type { ChatRequestBody, EtlDataParts, EtlUIMessage, ModelId } from '@/types/chat';
import type { DataQualityReport, DatasetColumn } from '@/types/dataset';
import { getDataset, getQualityReport, listDatasets, toSummary, type StoredDataset } from './db';
import { outlierFences } from './profiling';
import { generateQuery } from './sql';
import { buildPlan, type PlanFocus } from './transform';
import { createRun, getPlan, latestPlanFor, savePlan } from './workflows';

type Intent =
  | 'uploaded'
  | 'run-plan'
  | 'clean'
  | 'outliers'
  | 'sql'
  | 'pipeline'
  | 'schema'
  | 'quality'
  | 'summary'
  | 'preview'
  | 'download'
  | 'greeting'
  | 'help'
  | 'fallback';

const DATASET_INTENTS = new Set<Intent>([
  'uploaded', 'run-plan', 'clean', 'outliers', 'sql', 'pipeline', 'schema', 'quality', 'summary', 'preview', 'download',
]);

export function classifyIntent(text: string, message: EtlUIMessage): Intent {
  const action = message.metadata?.action;
  if (action?.type === 'dataset-uploaded') return 'uploaded';
  if (action?.type === 'run-plan') return 'run-plan';

  const q = text.toLowerCase();
  if (/\b(run|execute|apply|start|launch)\b.*\b(plan|pipeline|workflow|transformation)s?\b/.test(q)) return 'run-plan';
  if (/\b(outlier|anomal|spike|extreme|unusual)/.test(q)) return 'outliers';
  if (/\b(sql|query|select|top \d+|how many|average|avg|sum of|total|count|group by|per \w+|by (region|country|category|channel|status|tier|warehouse))\b/.test(q)) return 'sql';
  if (/\b(pipeline|transform|workflow|etl|standardi[sz]e|normali[sz]e|dedup|refine)/.test(q)) return 'pipeline';
  if (/\b(missing|null|nan|blank|empty|impute|fill|clean)/.test(q)) return 'clean';
  if (/\b(schema|columns?|fields?|data ?types?|structure)\b/.test(q)) return 'schema';
  if (/\b(quality|issues?|problems?|health|validate|validation|duplicates?)\b/.test(q)) return 'quality';
  if (/\b(summar|overview|describe|profile|tell me about|what('s| is) in)/.test(q)) return 'summary';
  if (/\b(preview|show|open|view|sample|first \d+ rows|head)\b/.test(q)) return 'preview';
  if (/\b(download|export)\b/.test(q)) return 'download';
  if (/^(hi|hello|hey|yo|good (morning|afternoon|evening))\b/.test(q)) return 'greeting';
  if (/\b(help|what can you|how do i|capabilit)/.test(q)) return 'help';
  return 'fallback';
}

function messageText(message: EtlUIMessage) {
  return message.parts
    .map((part) => (part.type === 'text' ? part.text : ''))
    .join(' ')
    .trim();
}

/** Streaming helpers around the UI message writer. */
class ResponseWriter {
  constructor(
    private readonly writer: UIMessageStreamWriter<EtlUIMessage>,
    private readonly signal: AbortSignal,
    private readonly pace: number,
  ) {}

  get aborted() {
    return this.signal.aborted;
  }

  status(label: string) {
    this.writer.write({ type: 'data-status', data: { label }, transient: true });
  }

  title(title: string) {
    this.writer.write({ type: 'data-title', data: { title }, transient: true });
  }

  data<K extends keyof EtlDataParts>(type: K, data: EtlDataParts[K]) {
    if (this.aborted) return;
    this.writer.write({ type: `data-${type}`, id: createId('part'), data } as InferUIMessageChunk<EtlUIMessage>);
  }

  async think(ms: number) {
    await sleep(ms * this.pace, this.signal);
  }

  /** Streams markdown in small word groups to mimic token generation. */
  async text(markdown: string) {
    if (this.aborted) return;
    const id = createId('txt');
    this.writer.write({ type: 'text-start', id });
    const tokens = markdown.match(/\s*\S+\s*/g) ?? [];
    let index = 0;
    while (index < tokens.length && !this.aborted) {
      const size = 1 + Math.floor(Math.random() * 3);
      this.writer.write({ type: 'text-delta', id, delta: tokens.slice(index, index + size).join('') });
      index += size;
      await sleep((14 + Math.random() * 22) * this.pace, this.signal);
    }
    this.writer.write({ type: 'text-end', id });
  }

  suggestions(items: string[]) {
    this.data('suggestions', { items });
  }
}

const code = (value: string) => `\`${value}\``;

/** "Top 10 by revenue" → "top 10 by revenue", leaving acronyms like "SQL" intact. */
function sentenceFragment(title: string) {
  return /^[A-Z][a-z]/.test(title) ? title.charAt(0).toLowerCase() + title.slice(1) : title;
}

function columnList(columns: DatasetColumn[], max = 3) {
  const names = columns.slice(0, max).map((column) => code(column.name));
  const rest = columns.length - max;
  return rest > 0 ? `${names.join(', ')} and ${rest} more` : names.join(', ');
}

function topIssues(report: DataQualityReport) {
  return report.issues
    .slice(0, 4)
    .map((issue) => `- **${issue.column === '*' ? 'All columns' : code(issue.column)}** — ${formatNumber(issue.count)} ${issue.detail.charAt(0).toLowerCase()}${issue.detail.slice(1)}`)
    .join('\n');
}

function healthVerdict(score: number) {
  if (score >= 90) return 'in great shape';
  if (score >= 75) return 'in decent shape with a few fixable issues';
  if (score >= 55) return 'usable, but needs cleanup before analysis';
  return 'in rough shape — clean it before relying on it';
}

function fixFor(column: DatasetColumn) {
  if (/(^id$|_id$|^sku$|email)/i.test(column.name)) return 'Drop rows (required field)';
  if (column.type === 'integer' || column.type === 'decimal') return 'Impute with median';
  if (column.type === 'date') return 'Leave null, flag for review';
  if (column.type === 'boolean') return 'Default to `false`';
  return 'Fill with `"Unknown"`';
}

function pandasSnippet(stored: StoredDataset, focus: PlanFocus) {
  const { meta } = stored;
  const dateColumn = meta.columns.find((column) => column.type === 'date');
  const countryColumn = meta.columns.find((column) => /country/i.test(column.name));
  const lines = [
    'import pandas as pd',
    '',
    `df = pd.read_csv("${meta.fileName.replace(/\.(xlsx|xls|tsv)$/, '.csv')}")`,
    'df = df.drop_duplicates()',
  ];
  const required = meta.columns.filter((column) => column.nullCount > 0 && /(_id$|email)/i.test(column.name));
  if (required.length) lines.push(`df = df.dropna(subset=[${required.map((column) => `"${column.name}"`).join(', ')}])`);
  const numeric = meta.columns.filter((column) => column.nullCount > 0 && (column.type === 'decimal' || column.type === 'integer'));
  for (const column of numeric) lines.push(`df["${column.name}"] = df["${column.name}"].fillna(df["${column.name}"].median())`);
  if (focus === 'full' && dateColumn) lines.push(`df["${dateColumn.name}"] = pd.to_datetime(df["${dateColumn.name}"], format="mixed").dt.date`);
  if (focus === 'full' && countryColumn) lines.push(`df["${countryColumn.name}"] = df["${countryColumn.name}"].str.strip().map(ISO_CODES).fillna(df["${countryColumn.name}"])`);
  lines.push('', `df.to_csv("${meta.name}_clean.csv", index=False)`);
  return lines.join('\n');
}

function preview(stored: StoredDataset): EtlDataParts['dataset-preview'] {
  return { dataset: toSummary(stored.meta), columns: stored.meta.columns, rows: stored.rows.slice(0, 20) };
}

async function respond(intent: Intent, question: string, message: EtlUIMessage, stored: StoredDataset | undefined, w: ResponseWriter) {
  if (!stored && DATASET_INTENTS.has(intent)) {
    const available = listDatasets();
    await w.think(300);
    await w.text(
      available.length > 0
        ? `I need a dataset to work with. Pick one from the **dataset selector** at the top, or upload a new CSV, TSV, or Excel file.\n\nAvailable in this workspace:\n${available
            .slice(0, 5)
            .map((dataset) => `- **${dataset.name}** — ${formatNumber(dataset.rowCount)} rows × ${dataset.columnCount} columns`)
            .join('\n')}`
        : 'Upload a CSV, TSV, or Excel file to get started — drag it into the chat or use the paperclip in the composer.',
    );
    return;
  }

  const report = stored ? getQualityReport(stored.meta.id) : undefined;
  const meta = stored?.meta;

  switch (intent) {
    case 'uploaded': {
      const { meta: m } = stored!;
      w.status('Profiling schema…');
      await w.think(500);
      w.status(`Scanning ${formatNumber(m.rowCount)} rows for quality issues…`);
      await w.think(600);
      await w.text(
        `Uploaded **${m.fileName}** — ${formatNumber(m.rowCount)} rows × ${m.columnCount} columns (${formatBytes(m.sizeBytes)}${m.sheetName ? `, sheet “${m.sheetName}”` : ''}). Here's the first look:`,
      );
      w.data('dataset-preview', preview(stored!));
      await w.think(200);
      await w.text(
        `**Health score: ${report!.score}/100** — the data is ${healthVerdict(report!.score)}.${report!.issues.length ? `\n\n${topIssues(report!)}` : ''}\n\nWhat would you like to do next?`,
      );
      w.suggestions(['Summarize this dataset', 'Clean missing values', 'Build a transformation pipeline']);
      return;
    }

    case 'run-plan': {
      const action = message.metadata?.action;
      let plan = action?.type === 'run-plan' ? safePlan(action.planId) : latestPlanFor(meta!.id);
      if (!plan) {
        w.status('Drafting a transformation plan…');
        plan = savePlan(buildPlan(meta!, report!, 'full'));
      }
      w.status('Starting workflow…');
      await w.think(400);
      const run = createRun(plan);
      await w.text(
        `Starting **${plan.title}** — ${plan.steps.length} steps. Progress updates live below; your original file stays untouched.`,
      );
      w.data('workflow-run', { runId: run.id, planId: plan.id, datasetId: plan.datasetId, title: plan.title });
      await w.think(200);
      await w.text(
        'When it finishes, the clean dataset appears in the **Datasets** panel. You can open it, set it as the active dataset, or download it as CSV.',
      );
      return;
    }

    case 'clean': {
      w.status('Checking for missing values…');
      await w.think(700);
      const nullable = meta!.columns.filter((column) => column.nullCount > 0).sort((a, b) => b.nullCount - a.nullCount);
      const missing = report!.metrics.find((metric) => metric.key === 'missingValues')!;
      if (nullable.length === 0) {
        await w.text(`Good news — **${meta!.name}** has no missing values across its ${meta!.columnCount} columns.`);
        w.data('quality-report', report!);
        await w.text('The remaining issues above are worth a look. Want me to build a pipeline for them?');
        w.suggestions(['Build a transformation pipeline', 'Detect outliers']);
        return;
      }
      await w.text(
        `I scanned **${meta!.name}** (${formatNumber(meta!.rowCount)} rows × ${meta!.columnCount} columns). There are **${formatNumber(missing.count)} missing values** across **${nullable.length} ${nullable.length === 1 ? 'column' : 'columns'}** — ${formatPercent(missing.ratio)} of all cells.\n\n| Column | Missing | Share | Suggested fix |\n|---|---:|---:|---|\n${nullable
          .slice(0, 6)
          .map((column) => `| ${code(column.name)} | ${formatNumber(column.nullCount)} | ${formatPercent(column.nullCount / meta!.rowCount)} | ${fixFor(column)} |`)
          .join('\n')}\n\nHere's the full quality picture:`,
      );
      w.data('quality-report', report!);
      w.status('Drafting cleanup plan…');
      await w.think(500);
      const plan = savePlan(buildPlan(meta!, report!, 'missing'));
      await w.text('This plan removes unrecoverable rows and imputes the rest without distorting distributions:');
      w.data('transformation-plan', plan);
      await w.text('Review the steps, then **Run pipeline** to produce a clean copy.');
      w.suggestions(['Run the transformation plan', 'Show rows with missing values as SQL', 'Detect outliers']);
      return;
    }

    case 'outliers': {
      const numeric = meta!.columns.filter((column) => column.type === 'integer' || column.type === 'decimal');
      w.status(`Analyzing ${numeric.length} numeric columns…`);
      await w.think(800);
      const flagged = report!.issues.filter((issue) => issue.metric === 'outliers');
      if (flagged.length === 0) {
        await w.text(
          `I checked ${numeric.length} numeric ${numeric.length === 1 ? 'column' : 'columns'} (${columnList(numeric)}) with the interquartile-range method — **no extreme outliers** beyond 3×IQR.`,
        );
        w.suggestions(['Summarize this dataset', 'Generate SQL for the top 10 rows']);
        return;
      }
      const lines = flagged.map((issue) => {
        const fences = outlierFences(stored!.rows, issue.column);
        return `- **${code(issue.column)}** — ${formatNumber(issue.count)} extreme ${issue.count === 1 ? 'value' : 'values'}, up to **${issue.examples[0]}** (median ${fences?.median.toLocaleString('en-US', { maximumFractionDigits: 2 })}, P99 ${fences?.p99.toLocaleString('en-US', { maximumFractionDigits: 2 })})`;
      });
      await w.text(
        `I checked ${numeric.length} numeric columns using the interquartile-range method — values beyond **3×IQR** from the quartiles are flagged as extreme.\n\n${lines.join('\n')}\n\nThis query isolates the most extreme rows so you can inspect them:`,
      );
      w.status('Generating SQL…');
      await w.think(400);
      w.data('sql', generateQuery(`outliers in ${flagged[0].column}`, meta!, stored!.rows));
      const plan = savePlan(buildPlan(meta!, report!, 'outliers'));
      await w.text(
        '**Recommendation:** values this far above the 99th percentile usually come from data-entry or unit errors rather than real behavior. Cap them at P99 for aggregate analysis, and keep the raw rows for audit:',
      );
      w.data('transformation-plan', plan);
      w.suggestions(['Run the transformation plan', 'Summarize this dataset']);
      return;
    }

    case 'sql': {
      w.status('Reading schema…');
      await w.think(400);
      w.status('Generating SQL…');
      await w.think(500);
      const query = generateQuery(question, meta!, stored!.rows);
      const spec = query.spec;
      const explain: string[] = [];
      if (spec.where.length) explain.push(`Filters on ${spec.where.map((condition) => code(condition.column)).join(', ')}`);
      if (spec.groupBy.length) explain.push(`Groups rows by ${spec.groupBy.map(code).join(', ')}`);
      if (spec.aggregates.length) explain.push(`Computes ${spec.aggregates.map((aggregate) => `${aggregate.fn.toUpperCase()}(${aggregate.column})`).join(', ')}`);
      if (spec.orderBy) explain.push(`Sorts by ${code(spec.orderBy.column)} ${spec.orderBy.direction === 'desc' ? 'descending' : 'ascending'}`);
      if (spec.limit) explain.push(`Returns at most ${spec.limit} rows`);
      await w.text(`Here's a query for **${sentenceFragment(query.title)}** against ${code(query.spec.table)}:`);
      w.data('sql', query);
      await w.text(
        `**How it works**\n${explain.map((line) => `- ${line}`).join('\n')}\n\nPress **Run** to execute it against the dataset, or ask me to adjust filters, grouping, or sorting.`,
      );
      w.suggestions(['Break this down by another column', 'Detect outliers', 'Explain the schema']);
      return;
    }

    case 'pipeline': {
      w.status('Profiling data quality…');
      await w.think(600);
      w.status('Drafting transformation plan…');
      await w.think(700);
      const plan = savePlan(buildPlan(meta!, report!, 'full'));
      const duplicates = report!.metrics.find((metric) => metric.key === 'duplicates')!.count;
      const required = meta!.columns.filter((column) => column.nullCount > 0 && /(_id$|email|^sku$)/i.test(column.name));
      const estimate = meta!.rowCount - duplicates - required.reduce((sum, column) => sum + column.nullCount, 0);
      await w.text(
        `Here's a ${plan.steps.length}-step pipeline to turn **${meta!.name}** into an analysis-ready table. Steps run in order and are safe to re-run:`,
      );
      w.data('transformation-plan', plan);
      await w.text(
        `**Expected result:** ≈${formatNumber(Math.max(0, estimate))} rows with consistent types${meta!.columns.some((column) => column.type === 'date') ? ', ISO-8601 dates' : ''}${meta!.columns.some((column) => /country/i.test(column.name)) ? ', and ISO country codes' : ''}.\n\nPrefer to run it yourself? Here's the equivalent pandas:\n\n\`\`\`python\n${pandasSnippet(stored!, 'full')}\n\`\`\``,
      );
      w.suggestions(['Run the transformation plan', 'Explain the schema', 'Detect outliers']);
      return;
    }

    case 'schema': {
      w.status('Inspecting columns…');
      await w.think(600);
      const nullable = meta!.columns.filter((column) => column.nullable);
      const mismatched = new Set(report!.issues.filter((issue) => issue.metric === 'typeMismatches').map((issue) => issue.column));
      const key = meta!.columns.find((column) => column.nullCount === 0 && column.uniqueCount >= meta!.rowCount * 0.98);
      const notes: string[] = [];
      if (key) {
        notes.push(
          key.uniqueCount === meta!.rowCount
            ? `${code(key.name)} is unique across all rows — a good primary key.`
            : `${code(key.name)} is nearly unique (${formatNumber(meta!.rowCount - key.uniqueCount)} repeats from duplicate rows) — dedupe before using it as a key.`,
        );
      }
      for (const issue of report!.issues.filter((issue) => issue.metric === 'typeMismatches').slice(0, 3)) {
        notes.push(`${code(issue.column)}: ${issue.detail.toLowerCase()}${issue.examples.length ? ` (e.g. ${issue.examples.slice(0, 2).map((example) => code(example)).join(', ')})` : ''}.`);
      }
      await w.text(
        `**${meta!.name}** has ${meta!.columnCount} columns. ${nullable.length} ${nullable.length === 1 ? 'is' : 'are'} nullable and ${mismatched.size} ${mismatched.size === 1 ? 'has' : 'have'} values that don't match the inferred type.`,
      );
      w.data('schema', { datasetId: meta!.id, datasetName: meta!.name, rowCount: meta!.rowCount, columns: meta!.columns });
      if (notes.length) await w.text(`**Notes**\n${notes.map((note) => `- ${note}`).join('\n')}`);
      w.suggestions(['Build a transformation pipeline', 'Generate SQL for the top 10 rows', 'Check data quality']);
      return;
    }

    case 'quality': {
      w.status(`Running ${report!.metrics.length} quality checks…`);
      await w.think(900);
      await w.text(`**${meta!.name}** scores **${report!.score}/100** — it's ${healthVerdict(report!.score)}.`);
      w.data('quality-report', report!);
      if (report!.issues.length) await w.text(`**Biggest issues**\n${topIssues(report!)}`);
      w.suggestions(['Build a transformation pipeline', 'Clean missing values', 'Detect outliers']);
      return;
    }

    case 'summary': {
      w.status('Reading dataset…');
      await w.think(500);
      const numeric = meta!.columns.filter((column) => column.type === 'integer' || column.type === 'decimal');
      const categories = meta!.columns.filter((column) => column.type === 'category');
      const dates = meta!.columns.filter((column) => column.type === 'date');
      await w.text(
        `**${meta!.name}** has **${formatNumber(meta!.rowCount)} rows** and **${meta!.columnCount} columns** (${formatBytes(meta!.sizeBytes)}, ${meta!.format.toUpperCase()}).`,
      );
      w.data('dataset-preview', preview(stored!));
      const glance: string[] = [];
      if (numeric.length)
        glance.push(
          `**Numeric:** ${numeric
            .slice(0, 3)
            .map((column) => `${code(column.name)} (mean ${column.stats?.mean.toLocaleString('en-US')})`)
            .join(', ')}`,
        );
      if (categories.length)
        glance.push(`**Categorical:** ${categories.slice(0, 3).map((column) => `${code(column.name)} (${column.uniqueCount} values)`).join(', ')}`);
      if (dates.length) glance.push(`**Dates:** ${columnList(dates)}`);
      glance.push(`**Health score:** ${report!.score}/100 — ${healthVerdict(report!.score)}`);
      w.status('Running quality checks…');
      await w.think(500);
      await w.text(`**At a glance**\n${glance.map((line) => `- ${line}`).join('\n')}`);
      w.data('quality-report', report!);
      w.suggestions(['Build a transformation pipeline', 'Explain the schema', 'Generate SQL for the top 10 rows']);
      return;
    }

    case 'preview': {
      await w.think(400);
      await w.text(`Here are the first 20 rows of **${meta!.name}**:`);
      w.data('dataset-preview', preview(stored!));
      w.suggestions(['Summarize this dataset', 'Explain the schema']);
      return;
    }

    case 'download': {
      await w.think(300);
      const related = listDatasets().filter((dataset) => dataset.id === meta!.id || dataset.parentId === meta!.id);
      await w.text(
        `Download links (CSV):\n\n${related
          .map((dataset) => `- [${dataset.name}.csv](/api/datasets/${dataset.id}/download) — ${formatNumber(dataset.rowCount)} rows${dataset.source === 'transformed' ? ' · cleaned' : ''}`)
          .join('\n')}`,
      );
      return;
    }

    case 'greeting':
    case 'help': {
      await w.think(250);
      await w.text(
        `${intent === 'greeting' ? 'Hi! ' : ''}I'm your data refinement copilot. I can:\n\n- **Profile** datasets and explain schemas\n- **Find quality issues** — nulls, duplicates, outliers, type mismatches\n- **Generate SQL** from plain English\n- **Build and run** transformation pipelines\n\n${meta ? `You're working with **${meta.name}**. What would you like to know?` : 'Upload a CSV, TSV, or Excel file to get started.'}`,
      );
      w.suggestions(meta ? ['Summarize this dataset', 'Check data quality', 'Explain the schema'] : []);
      return;
    }

    case 'fallback': {
      await w.think(400);
      await w.text(
        meta
          ? `I can answer that best as a query or a transformation. For **${meta.name}**, try asking me to:\n\n- *"Show total ${meta.columns.find((column) => column.type === 'decimal')?.name ?? 'rows'} by ${meta.columns.find((column) => column.type === 'category')?.name ?? 'category'}"*\n- *"Find rows with missing ${[...meta.columns].sort((a, b) => b.nullCount - a.nullCount)[0].name}"*\n- *"Build a pipeline that standardizes this data"*`
          : 'Upload a dataset and I can profile it, clean it, or turn your questions into SQL.',
      );
      w.suggestions(meta ? ['Summarize this dataset', 'Check data quality'] : []);
      return;
    }
  }
}

function safePlan(planId: string) {
  try {
    return getPlan(planId);
  } catch {
    return undefined;
  }
}

const TITLES: Partial<Record<Intent, string>> = {
  uploaded: 'Explore',
  'run-plan': 'Run pipeline on',
  clean: 'Clean missing values in',
  outliers: 'Outlier analysis for',
  sql: 'SQL for',
  pipeline: 'Transformation pipeline for',
  schema: 'Schema of',
  quality: 'Data quality of',
  summary: 'Summary of',
  preview: 'Preview',
  download: 'Export',
};

const PACE: Record<ModelId, number> = { 'refinery-pro': 1, 'refinery-fast': 0.45, 'refinery-sql': 0.8 };

export function createAgentStream(body: ChatRequestBody, signal: AbortSignal) {
  const { message } = body;
  const text = messageText(message);
  const intent = classifyIntent(text, message);
  const datasetId = message.metadata?.action?.type === 'dataset-uploaded' ? message.metadata.action.datasetId : body.datasetId;
  const stored = datasetId ? getDataset(datasetId) : undefined;

  return createUIMessageStream<EtlUIMessage>({
    execute: async ({ writer }) => {
      const w = new ResponseWriter(writer, signal, PACE[body.modelId] ?? 1);
      writer.write({
        type: 'start',
        messageMetadata: { createdAt: Date.now(), modelId: body.modelId, datasetId: stored?.meta.id ?? null },
      });
      const prefix = TITLES[intent];
      if (prefix && stored) w.title(`${prefix} ${stored.meta.name}`);
      w.status('Thinking…');
      await respond(intent, text, message, stored, w);
      writer.write({ type: 'finish' });
    },
    onError: (error) => {
      console.error('[chat] agent failed', error);
      return 'Something went wrong while processing your request. Please try again.';
    },
  });
}
