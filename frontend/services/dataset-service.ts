import type { DataQualityReport, Dataset, DatasetRowsResponse, DatasetSummary } from '@/types/dataset';
import { apiFetch, apiUrl } from './api-client';

export const datasetService = {
  list: () => apiFetch<DatasetSummary[]>('/api/datasets'),

  get: (id: string) => apiFetch<Dataset>(`/api/datasets/${encodeURIComponent(id)}`),

  rows: (id: string, limit?: number) =>
    apiFetch<DatasetRowsResponse>(`/api/datasets/${encodeURIComponent(id)}/rows${limit ? `?limit=${limit}` : ''}`),

  quality: (id: string) => apiFetch<DataQualityReport>(`/api/datasets/${encodeURIComponent(id)}/quality`),

  upload: (file: File) => {
    const body = new FormData();
    body.append('file', file);
    return apiFetch<Dataset>('/api/datasets', { method: 'POST', body });
  },

  remove: (id: string) => apiFetch<void>(`/api/datasets/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  downloadUrl: (id: string, format: 'csv' | 'tsv' = 'csv') =>
    apiUrl(`/api/datasets/${encodeURIComponent(id)}/download?format=${format}`),
};
