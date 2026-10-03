import type { ModelId } from '@/types/chat';

export const APP_NAME = 'Refinery';
export const WORKSPACE_NAME = 'Acme Analytics';

/** Placeholder identity until auth is wired up. */
export const CURRENT_USER = { name: 'Alex Rivera', email: 'alex@acme.io', initials: 'AR', plan: 'Team' } as const;

/** Base URL for the data API. Empty string = same-origin Next.js route handlers (mock backend). */
export const API_BASE_URL = process.env.NEXT_PUBLIC_ETL_API_BASE_URL ?? '';

export const STORAGE_KEYS = {
  preferences: 'refinery.preferences',
  conversations: 'refinery.conversations',
  activeDataset: 'refinery.active-dataset',
} as const;

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export const ACCEPTED_FILE_TYPES = {
  'text/csv': ['.csv'],
  'text/tab-separated-values': ['.tsv'],
  'application/vnd.ms-excel': ['.xls'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
} as const;

export const ACCEPT_ATTRIBUTE = '.csv,.tsv,.xls,.xlsx,text/csv,text/tab-separated-values';

export interface ModelOption {
  id: ModelId;
  name: string;
  description: string;
  badge?: string;
}

export const MODELS: ModelOption[] = [
  {
    id: 'refinery-pro',
    name: 'Refinery Pro',
    description: 'Best for multi-step transformations and data quality reasoning',
    badge: 'Default',
  },
  { id: 'refinery-fast', name: 'Refinery Fast', description: 'Low-latency answers for quick exploration' },
  { id: 'refinery-sql', name: 'Refinery SQL', description: 'Tuned for SQL generation and query optimization' },
];

export const DEFAULT_MODEL: ModelId = 'refinery-pro';

export const SUGGESTIONS = [
  {
    id: 'clean',
    title: 'Clean Missing Values',
    description: 'Find nulls and propose fixes',
    prompt: 'Find missing values in this dataset and suggest how to clean them',
    icon: 'eraser',
  },
  {
    id: 'outliers',
    title: 'Detect Outliers',
    description: 'Spot anomalies in numeric columns',
    prompt: 'Detect outliers in the numeric columns',
    icon: 'scatter',
  },
  {
    id: 'sql',
    title: 'Generate SQL',
    description: 'Turn a question into a query',
    prompt: 'Generate SQL to find the top 10 records by the largest numeric column',
    icon: 'code',
  },
  {
    id: 'pipeline',
    title: 'Build Transformation Pipeline',
    description: 'Plan a multi-step ETL workflow',
    prompt: 'Build a transformation pipeline to produce a clean, analysis-ready dataset',
    icon: 'workflow',
  },
  {
    id: 'summary',
    title: 'Summarize Dataset',
    description: 'Profile rows, columns, and quality',
    prompt: 'Summarize this dataset',
    icon: 'chart',
  },
  {
    id: 'schema',
    title: 'Explain Schema',
    description: 'Column types, nulls, and samples',
    prompt: 'Explain the schema of this dataset',
    icon: 'schema',
  },
] as const;

export const COMPOSER_ACTIONS = [
  { id: 'upload', label: 'Upload files' },
  { id: 'sql', label: 'Generate SQL', prompt: 'Generate SQL to ' },
  { id: 'analyze', label: 'Analyze data', prompt: 'Summarize this dataset' },
  { id: 'workflow', label: 'Build workflows', prompt: 'Build a transformation pipeline to ' },
] as const;
