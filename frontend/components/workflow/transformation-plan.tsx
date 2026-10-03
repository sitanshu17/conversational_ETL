'use client';

import { motion } from 'framer-motion';
import {
  Activity,
  Braces,
  CalendarClock,
  CaseSensitive,
  Check,
  Copy,
  Eraser,
  FileCheck2,
  Globe,
  Layers,
  PaintBucket,
  Play,
  Scissors,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { useChatContext } from '@/components/chat/chat-context';
import { ResponseCard } from '@/components/chat/response-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCopyToClipboard } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';
import type { TransformationOperation, TransformationPlan } from '@/types/workflow';

const OPERATION_ICONS: Record<TransformationOperation, LucideIcon> = {
  trim_whitespace: Scissors,
  deduplicate: Layers,
  drop_null_rows: Eraser,
  fill_missing: PaintBucket,
  standardize_country: Globe,
  normalize_dates: CalendarClock,
  cast_types: Braces,
  normalize_case: CaseSensitive,
  cap_outliers: Activity,
  write_output: FileCheck2,
};

export function TransformationPlanView({ plan }: { plan: TransformationPlan }) {
  const chat = useChatContext();
  const { copied, copy } = useCopyToClipboard();
  const started = chat?.startedPlanIds.has(plan.id) ?? false;

  const run = () =>
    chat?.send({ text: `Run the “${plan.title}” pipeline`, action: { type: 'run-plan', planId: plan.id } });

  return (
    <ResponseCard
      icon={Workflow}
      eyebrow="Transformation plan"
      title={plan.title}
      meta={`${plan.steps.length} steps · source ${plan.datasetName}`}
      footer={
        <>
          <Button size="sm" variant="brand" onClick={run} disabled={!chat || chat.busy || started}>
            {started ? <Check /> : <Play />}
            {started ? 'Pipeline started' : 'Run pipeline'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => copy(JSON.stringify(plan, null, 2))}>
            {copied ? <Check className="text-success" /> : <Copy />}
            {copied ? 'Copied' : 'Copy as JSON'}
          </Button>
          <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">Runs on a copy — the source is never modified.</span>
        </>
      }
    >
      <ol className="relative flex flex-col">
        {plan.steps.map((step, index) => {
          const Icon = OPERATION_ICONS[step.operation];
          const last = index === plan.steps.length - 1;
          return (
            <motion.li
              key={step.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.07, duration: 0.28, ease: 'easeOut' }}
              className="relative flex gap-3 pb-3 last:pb-0"
            >
              {!last ? (
                <span aria-hidden className="absolute top-10 bottom-0 left-[19px] w-px bg-gradient-to-b from-border-strong to-border" />
              ) : null}
              <span
                className={cn(
                  'relative z-[1] flex size-10 shrink-0 items-center justify-center rounded-xl border',
                  last ? 'border-success/30 bg-success-soft text-success' : 'border-border bg-background text-foreground/80',
                )}
              >
                <Icon className="size-4" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-xl border border-border bg-background px-3 py-2.5 transition-colors hover:border-border-strong">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-subtle-foreground tabular-nums">Step {index + 1}</span>
                  <span className="text-sm font-medium">{step.title}</span>
                  {step.impact ? (
                    <Badge variant="outline" className="ml-auto font-mono">
                      {step.impact}
                    </Badge>
                  ) : null}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{step.description}</p>
                {step.columns.length > 0 ? (
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {step.columns.slice(0, 6).map((column) => (
                      <code key={column} className="rounded bg-muted px-1.5 py-px font-mono text-[11px] text-muted-foreground">
                        {column}
                      </code>
                    ))}
                    {step.columns.length > 6 ? (
                      <span className="text-[11px] text-subtle-foreground">+{step.columns.length - 6} more</span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </motion.li>
          );
        })}
      </ol>
    </ResponseCard>
  );
}
