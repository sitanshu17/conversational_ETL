'use client';

import { motion } from 'framer-motion';
import { Activity, Braces, ChevronDown, CircleAlert, CircleDashed, Copy, ShieldCheck, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { ResponseCard } from '@/components/chat/response-card';
import { Badge } from '@/components/ui/badge';
import { formatNumber, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { DataQualityReport, IssueSeverity, QualityMetricKey } from '@/types/dataset';

const METRIC_ICONS: Record<QualityMetricKey, LucideIcon> = {
  missingValues: CircleDashed,
  duplicates: Copy,
  invalidRecords: CircleAlert,
  typeMismatches: Braces,
  outliers: Activity,
};

const SEVERITY: Record<IssueSeverity, { badge: 'success' | 'warning' | 'danger'; bar: string; label: string }> = {
  low: { badge: 'success', bar: 'bg-success', label: 'Low' },
  medium: { badge: 'warning', bar: 'bg-warning', label: 'Medium' },
  high: { badge: 'danger', bar: 'bg-danger', label: 'High' },
};

function scoreTone(score: number) {
  if (score >= 85) return { stroke: 'var(--success)', label: 'Healthy' };
  if (score >= 65) return { stroke: 'var(--warning)', label: 'Needs attention' };
  return { stroke: 'var(--danger)', label: 'Poor' };
}

function ScoreRing({ score }: { score: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const tone = scoreTone(score);
  return (
    <div className="relative size-16 shrink-0">
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
        <circle cx="32" cy="32" r={radius} fill="none" stroke="var(--muted)" strokeWidth="6" />
        <motion.circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={tone.stroke}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - score / 100) }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-lg font-semibold tabular-nums">{score}</span>
    </div>
  );
}

export function QualityReportView({ report }: { report: DataQualityReport }) {
  const [expanded, setExpanded] = useState(false);
  const tone = scoreTone(report.score);
  const issues = expanded ? report.issues : report.issues.slice(0, 4);

  return (
    <ResponseCard
      icon={ShieldCheck}
      eyebrow="Data quality report"
      title={report.datasetName}
      meta={`${formatNumber(report.rowCount)} rows × ${report.columnCount} columns`}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4 rounded-xl border border-border bg-background p-3">
          <ScoreRing score={report.score} />
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">Health score · {tone.label}</span>
            <span className="text-xs leading-relaxed text-muted-foreground">
              Weighted across missing values, duplicates, validation failures, type consistency, and outliers.
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          {report.metrics.map((metric, index) => {
            const Icon = METRIC_ICONS[metric.key];
            const severity = SEVERITY[metric.severity];
            return (
              <motion.div
                key={metric.key}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05, duration: 0.25 }}
                className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3 last:col-span-2 lg:last:col-span-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className="size-4 text-muted-foreground" />
                  <Badge variant={metric.count === 0 ? 'success' : severity.badge}>{metric.count === 0 ? 'Clean' : severity.label}</Badge>
                </div>
                <div className="flex flex-col">
                  <span className="text-xl font-semibold tracking-tight tabular-nums">{formatNumber(metric.count)}</span>
                  <span className="text-xs font-medium">{metric.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                    <motion.span
                      className={cn('block h-full rounded-full', metric.count === 0 ? 'bg-success' : severity.bar)}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, Math.max(metric.count ? 4 : 0, metric.ratio * 100 * 4))}%` }}
                      transition={{ delay: 0.2 + index * 0.05, duration: 0.6 }}
                    />
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">{formatPercent(metric.ratio)}</span>
                </div>
              </motion.div>
            );
          })}
        </div>

        {report.issues.length > 0 ? (
          <div className="rounded-xl border border-border">
            <div className="flex items-center justify-between border-b border-border/70 px-3 py-2">
              <span className="text-xs font-medium text-muted-foreground">Issues by column</span>
              <span className="text-xs text-subtle-foreground">{report.issues.length} found</span>
            </div>
            <ul className="divide-y divide-border/70">
              {issues.map((issue) => {
                const Icon = METRIC_ICONS[issue.metric];
                return (
                  <li key={`${issue.column}-${issue.metric}-${issue.detail}`} className="flex items-start gap-3 px-3 py-2.5">
                    <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-mono text-[12.5px] font-medium">{issue.column === '*' ? 'all columns' : issue.column}</span>
                        <span className="text-xs text-muted-foreground">{issue.detail}</span>
                      </div>
                      {issue.examples.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {issue.examples.map((example) => (
                            <code key={example} className="max-w-48 truncate rounded bg-muted px-1.5 py-px font-mono text-[11px] text-muted-foreground">
                              {example}
                            </code>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <span className="shrink-0 text-xs font-medium tabular-nums">{formatNumber(issue.count)}</span>
                  </li>
                );
              })}
            </ul>
            {report.issues.length > 4 ? (
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className="flex w-full items-center justify-center gap-1 border-t border-border/70 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
              >
                {expanded ? 'Show fewer' : `Show all ${report.issues.length} issues`}
                <ChevronDown className={cn('size-3.5 transition-transform', expanded && 'rotate-180')} />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </ResponseCard>
  );
}
