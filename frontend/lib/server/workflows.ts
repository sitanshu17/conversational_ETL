import 'server-only';
import { createId } from '@/lib/utils';
import type { TransformationPlan, WorkflowRun, WorkflowStage } from '@/types/workflow';
import { db, insertDataset, NotFoundError, requireDataset, type StoredRun } from './db';
import { applyPlan } from './transform';

const STAGES = [
  { id: 'upload', label: 'Dataset Uploaded' },
  { id: 'schema', label: 'Schema Profiled' },
  { id: 'quality', label: 'Data Quality Check' },
  { id: 'transform', label: 'Running Transformations' },
  { id: 'complete', label: 'Complete' },
] as const;

export function createRun(plan: TransformationPlan): WorkflowRun {
  const { meta } = requireDataset(plan.datasetId);
  const transformSteps = plan.steps.filter((step) => step.operation !== 'write_output').length;
  const durations = [500, 900, 1100, 1400 + transformSteps * 450, 600];
  const now = Date.now();

  const run: WorkflowRun = {
    id: createId('run'),
    planId: plan.id,
    planTitle: plan.title,
    datasetId: meta.id,
    datasetName: meta.name,
    status: 'queued',
    progress: 0,
    stages: STAGES.map((stage) => ({ ...stage, status: 'pending' })),
    rowsIn: meta.rowCount,
    createdAt: new Date(now).toISOString(),
  };
  db().runs.set(run.id, { run, plan, durations, startedAt: now });
  return advance(db().runs.get(run.id)!);
}

function stageDetail(stored: StoredRun, index: number): string | undefined {
  const { run, plan } = stored;
  switch (STAGES[index].id) {
    case 'upload':
      return `${run.rowsIn.toLocaleString()} rows loaded from ${run.datasetName}`;
    case 'schema':
      return 'Column types and nullability inferred';
    case 'quality':
      return 'Validation rules evaluated';
    case 'transform':
      return `${plan.steps.filter((step) => step.operation !== 'write_output').length} transformation steps`;
    case 'complete':
      return run.rowsOut !== undefined ? `${run.rowsOut.toLocaleString()} clean rows written` : undefined;
  }
}

/** Derives run state from elapsed wall-clock time; materializes the output once finished. */
function advance(stored: StoredRun): WorkflowRun {
  const { run, durations, startedAt } = stored;
  if (run.status === 'succeeded' || run.status === 'failed') return run;

  const elapsed = Date.now() - startedAt;
  const total = durations.reduce((sum, ms) => sum + ms, 0);
  let cursor = 0;

  const stages: WorkflowStage[] = STAGES.map((stage, index) => {
    const start = cursor;
    const end = cursor + durations[index];
    cursor = end;
    const base = { ...stage, detail: stageDetail(stored, index) };
    if (elapsed >= end) {
      return {
        ...base,
        status: 'complete',
        startedAt: new Date(startedAt + start).toISOString(),
        finishedAt: new Date(startedAt + end).toISOString(),
      };
    }
    if (elapsed >= start) return { ...base, status: 'running', startedAt: new Date(startedAt + start).toISOString() };
    return { ...base, status: 'pending' };
  });

  if (elapsed >= total) {
    try {
      const dataset = requireDataset(run.datasetId);
      const result = applyPlan(dataset.meta, dataset.rows, stored.plan);
      const output = insertDataset({
        name: `${dataset.meta.name}_clean`,
        fileName: `${dataset.meta.name}_clean.csv`,
        format: 'csv',
        source: 'transformed',
        columns: result.columns,
        rows: result.rows,
        parentId: dataset.meta.id,
        delimiter: ',',
      });
      run.rowsOut = output.meta.rowCount;
      run.outputDatasetId = output.meta.id;
      run.status = 'succeeded';
      run.finishedAt = new Date(startedAt + total).toISOString();
      stages[stages.length - 1].detail = stageDetail(stored, stages.length - 1);
    } catch (error) {
      run.status = 'failed';
      const running = stages.findIndex((stage) => stage.status !== 'complete');
      stages[running === -1 ? stages.length - 1 : running] = {
        ...stages[running === -1 ? stages.length - 1 : running],
        status: 'failed',
        detail: error instanceof Error ? error.message : 'Transformation failed',
      };
    }
  } else {
    run.status = elapsed < durations[0] / 2 ? 'queued' : 'running';
  }

  run.stages = stages;
  run.progress = run.status === 'succeeded' ? 1 : Math.min(0.99, elapsed / total);
  return run;
}

export function getRun(id: string): WorkflowRun {
  const stored = db().runs.get(id);
  if (!stored) throw new NotFoundError(`Workflow run ${id} was not found.`);
  return advance(stored);
}

export function listRuns(): WorkflowRun[] {
  return [...db().runs.values()].map(advance).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function savePlan(plan: TransformationPlan) {
  db().plans.set(plan.id, plan);
  return plan;
}

export function getPlan(id: string) {
  const plan = db().plans.get(id);
  if (!plan) throw new NotFoundError(`Transformation plan ${id} was not found.`);
  return plan;
}

export function latestPlanFor(datasetId: string) {
  return [...db().plans.values()]
    .filter((plan) => plan.datasetId === datasetId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}
