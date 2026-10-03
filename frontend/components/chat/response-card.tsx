import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Shared chrome for rich assistant response components. */
export function ResponseCard({
  icon: Icon,
  eyebrow,
  title,
  meta,
  actions,
  children,
  footer,
  className,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('not-prose my-4 overflow-hidden rounded-2xl border border-border bg-card shadow-xs', className)}>
      <header className="flex flex-wrap items-start gap-3 border-b border-border/70 px-4 py-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
          <Icon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-[11px] font-medium tracking-wide text-subtle-foreground uppercase">{eyebrow}</span>
          <h3 className="truncate text-[15px] font-semibold tracking-tight">{title}</h3>
          {meta ? <div className="mt-0.5 text-xs text-muted-foreground">{meta}</div> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
      </header>
      <div className="p-4">{children}</div>
      {footer ? <footer className="flex flex-wrap items-center gap-2 border-t border-border/70 bg-muted/30 px-4 py-3">{footer}</footer> : null}
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-border bg-background px-3 py-2.5">
      <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold tracking-tight tabular-nums">{value}</span>
      {hint ? <span className="text-[11px] text-subtle-foreground">{hint}</span> : null}
    </div>
  );
}
