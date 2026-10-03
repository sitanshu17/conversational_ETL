'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { queryKeys } from '@/lib/query-keys';
import { sqlService, workflowService } from '@/services/workflow-service';

const isActive = (status: string | undefined) => status === 'queued' || status === 'running';

/** Polls a workflow run until it reaches a terminal state. */
export function useWorkflowRun(runId: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.workflows.run(runId),
    queryFn: () => workflowService.get(runId),
    refetchInterval: (current) => (isActive(current.state.data?.status) || !current.state.data ? 400 : false),
    refetchIntervalInBackground: true,
    retry: 1,
  });

  // When a run finishes, its output dataset and history become visible elsewhere.
  const status = query.data?.status;
  const previous = useRef(status);
  useEffect(() => {
    if (isActive(previous.current) && status && !isActive(status)) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.datasets.list() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.workflows.list() });
    }
    previous.current = status;
  }, [status, queryClient]);

  return query;
}

export function useWorkflowRuns() {
  return useQuery({
    queryKey: queryKeys.workflows.list(),
    queryFn: workflowService.list,
    refetchInterval: (current) => (current.state.data?.some((run) => isActive(run.status)) ? 1500 : false),
  });
}

export function useExecuteQuery() {
  return useMutation({ mutationFn: sqlService.execute });
}
