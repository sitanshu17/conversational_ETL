export const queryKeys = {
  datasets: {
    all: ['datasets'] as const,
    list: () => [...queryKeys.datasets.all, 'list'] as const,
    detail: (id: string) => [...queryKeys.datasets.all, 'detail', id] as const,
    rows: (id: string) => [...queryKeys.datasets.all, 'rows', id] as const,
    quality: (id: string) => [...queryKeys.datasets.all, 'quality', id] as const,
  },
  workflows: {
    all: ['workflows'] as const,
    list: () => [...queryKeys.workflows.all, 'list'] as const,
    run: (id: string) => [...queryKeys.workflows.all, 'run', id] as const,
  },
};
