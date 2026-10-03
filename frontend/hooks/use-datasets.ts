'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { queryKeys } from '@/lib/query-keys';
import { datasetService } from '@/services/dataset-service';
import { useDatasetStore } from '@/store/dataset-store';
import type { Dataset, DatasetSummary } from '@/types/dataset';

export function useDatasets() {
  return useQuery({ queryKey: queryKeys.datasets.list(), queryFn: datasetService.list, staleTime: 30_000 });
}

export function useDataset(id: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.datasets.detail(id ?? ''),
    queryFn: () => datasetService.get(id!),
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  });
}

export function useDatasetRows(id: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.datasets.rows(id ?? ''),
    queryFn: () => datasetService.rows(id!),
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  });
}

export function useQualityReport(id: string | null | undefined) {
  return useQuery({
    queryKey: queryKeys.datasets.quality(id ?? ''),
    queryFn: () => datasetService.quality(id!),
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  });
}

/** The active dataset's summary, resolved from the cached dataset list. */
export function useActiveDataset(): DatasetSummary | undefined {
  const activeId = useDatasetStore((state) => state.activeDatasetId);
  const { data } = useDatasets();
  return data?.find((dataset) => dataset.id === activeId);
}

export function useUploadDataset() {
  const queryClient = useQueryClient();
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);

  return useMutation({
    mutationFn: datasetService.upload,
    onSuccess: (dataset: Dataset) => {
      queryClient.setQueryData(queryKeys.datasets.detail(dataset.id), dataset);
      queryClient.setQueryData<DatasetSummary[]>(queryKeys.datasets.list(), (previous) => [
        dataset,
        ...(previous ?? []).filter((item) => item.id !== dataset.id),
      ]);
      void queryClient.invalidateQueries({ queryKey: queryKeys.datasets.list() });
      setActiveDataset(dataset.id);
    },
    onError: (error) => toast.error('Upload failed', { description: error.message }),
  });
}

export function useDeleteDataset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: datasetService.remove,
    // Optimistically drop it from the list; roll back if the server refuses.
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.datasets.list() });
      const previous = queryClient.getQueryData<DatasetSummary[]>(queryKeys.datasets.list());
      queryClient.setQueryData<DatasetSummary[]>(queryKeys.datasets.list(), (list) => list?.filter((item) => item.id !== id));
      const { activeDatasetId, setActiveDataset } = useDatasetStore.getState();
      if (activeDatasetId === id) setActiveDataset(previous?.find((item) => item.id !== id)?.id ?? null);
      return { previous };
    },
    onError: (error, _id, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.datasets.list(), context.previous);
      toast.error('Could not delete dataset', { description: error.message });
    },
    onSuccess: () => toast.success('Dataset deleted'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.datasets.all }),
  });
}
