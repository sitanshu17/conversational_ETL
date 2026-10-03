import type { QueryResult } from '@/types/sql';
import type { WorkflowRun } from '@/types/workflow';
import { apiFetch } from './api-client';

export const workflowService = {
  list: () => apiFetch<WorkflowRun[]>('/api/workflows'),

  get: (runId: string) => apiFetch<WorkflowRun>(`/api/workflows/${encodeURIComponent(runId)}`),

  start: (planId: string) =>
    apiFetch<WorkflowRun>('/api/workflows', { method: 'POST', body: JSON.stringify({ planId }) }),
};

export const sqlService = {
  execute: (queryId: string) =>
    apiFetch<QueryResult>('/api/sql/execute', { method: 'POST', body: JSON.stringify({ queryId }) }),
};
