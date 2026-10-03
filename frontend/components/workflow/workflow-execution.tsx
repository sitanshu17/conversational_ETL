'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, CircleCheck, Download, ExternalLink, LoaderCircle, Rocket, X } from 'lucide-react';
import Link from 'next/link';
import { ResponseCard } from '@/components/chat/response-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useWorkflowRun } from '@/hooks/use-workflows';
import { formatDuration, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { datasetService } from '@/services/dataset-service';
import { useDatasetStore } from '@/store/dataset-store';
import type { WorkflowRunRef } from '@/types/chat';
import type { WorkflowStage } from '@/types/workflow';

function StageIcon({ status }: { status: WorkflowStage['status'] }) {
  return (
    <span
      className={cn(
        'relative z-[1] flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] transition-colors duration-300',
        status === 'complete' && 'border-success bg-success text-white',
        status === 'running' && 'border-brand bg-brand-soft text-brand',
        status === 'pending' && 'border-border-strong bg-background text-subtle-foreground',
        status === 'failed' && 'border-danger bg-danger text-white',
      )}
    >
      {status === 'complete' ? (
        <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }}>
          <Check className="size-3.5" strokeWidth={3} />
        </motion.span>
      ) : status === 'running' ? (
        <LoaderCircle className="size-3.5 animate-spin" />
      ) : status === 'failed' ? (
        <X className="size-3.5" strokeWidth={3} />
      ) : (
        <span className="size-1.5 rounded-full bg-current" />
      )}
    </span>
  );
}

function stageDuration(stage: WorkflowStage) {
  if (!stage.startedAt || !stage.finishedAt) return null;
  return formatDuration(new Date(stage.finishedAt).getTime() - new Date(stage.startedAt).getTime());
}

export function WorkflowExecutionPanel({ reference }: { reference: WorkflowRunRef }) {
  const { data: run, isError } = useWorkflowRun(reference.runId);
  const activeDatasetId = useDatasetStore((state) => state.activeDatasetId);
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);

  const status = run?.status;
  const statusBadge =
    status === 'succeeded' ? (
      <Badge variant="success">Succeeded</Badge>
    ) : status === 'failed' ? (
      <Badge variant="danger">Failed</Badge>
    ) : (
      <Badge variant="brand">
        <LoaderCircle className="animate-spin" /> {status === 'queued' ? 'Queued' : 'Running'}
      </Badge>
    );

  return (
    <ResponseCard
      icon={Rocket}
      eyebrow="Workflow execution"
      title={reference.title}
      meta={run ? `Run ${run.id.slice(-8)} · ${formatNumber(run.rowsIn)} input rows` : 'Starting…'}
      actions={run ? statusBadge : null}
      footer={
        run?.status === 'succeeded' && run.outputDatasetId ? (
          <>
            <Button size="sm" asChild>
              <Link href={`/datasets/${run.outputDatasetId}`}>
                <ExternalLink /> Open dataset
              </Link>
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={activeDatasetId === run.outputDatasetId}
              onClick={() => setActiveDataset(run.outputDatasetId!)}
            >
              {activeDatasetId === run.outputDatasetId ? <Check /> : <CircleCheck />}
              {activeDatasetId === run.outputDatasetId ? 'Active dataset' : 'Set as active'}
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a href={datasetService.downloadUrl(run.outputDatasetId)} download>
                <Download /> Download CSV
              </a>
            </Button>
          </>
        ) : null
      }
    >
      {isError ? (
        <p className="text-sm text-muted-foreground">
          This run is no longer available — the workspace backend was restarted. Ask me to run the pipeline again.
        </p>
      ) : !run ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-6" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <motion.div
                className={cn('h-full rounded-full', run.status === 'failed' ? 'bg-danger' : run.status === 'succeeded' ? 'bg-success' : 'bg-brand')}
                initial={false}
                animate={{ width: `${Math.round(run.progress * 100)}%` }}
                transition={{ ease: 'linear', duration: 0.4 }}
              />
            </div>
            <span className="w-10 text-right text-xs font-medium tabular-nums">{Math.round(run.progress * 100)}%</span>
          </div>

          <ol className="flex flex-col">
            {run.stages.map((stage, index) => (
              <li key={stage.id} className="relative flex gap-3 pb-4 last:pb-0">
                {index < run.stages.length - 1 ? (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-6 bottom-0 left-[11.5px] w-px transition-colors duration-500',
                      stage.status === 'complete' ? 'bg-success/60' : 'bg-border',
                    )}
                  />
                ) : null}
                <StageIcon status={stage.status} />
                <div className="flex min-w-0 flex-1 flex-col pt-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'text-sm',
                        stage.status === 'pending' ? 'text-muted-foreground' : 'font-medium',
                        stage.status === 'running' && 'text-brand',
                      )}
                    >
                      {stage.label}
                    </span>
                    {stageDuration(stage) ? (
                      <span className="ml-auto text-[11px] text-subtle-foreground tabular-nums">{stageDuration(stage)}</span>
                    ) : null}
                  </div>
                  <AnimatePresence initial={false}>
                    {stage.detail && stage.status !== 'pending' ? (
                      <motion.span
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="text-xs text-muted-foreground"
                      >
                        {stage.detail}
                      </motion.span>
                    ) : null}
                  </AnimatePresence>
                </div>
              </li>
            ))}
          </ol>

          {run.status === 'succeeded' && run.rowsOut !== undefined ? (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-success/25 bg-success-soft px-3 py-2.5 text-sm"
            >
              <span className="flex items-center gap-2 font-medium text-success">
                <CircleCheck className="size-4" /> Clean dataset ready
              </span>
              <span className="flex items-center gap-1.5 text-muted-foreground tabular-nums">
                {formatNumber(run.rowsIn)} <ArrowRight className="size-3.5" /> {formatNumber(run.rowsOut)} rows
              </span>
              {run.finishedAt ? (
                <span className="text-muted-foreground tabular-nums">
                  {formatDuration(new Date(run.finishedAt).getTime() - new Date(run.createdAt).getTime())}
                </span>
              ) : null}
            </motion.div>
          ) : null}
        </div>
      )}
    </ResponseCard>
  );
}
