import {
  AtSign,
  Binary,
  Calendar,
  FileSpreadsheet,
  FileText,
  Hash,
  Percent,
  Tags,
  ToggleLeft,
  Type,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { ColumnType, DatasetFormat, DatasetSource } from '@/types/dataset';

const TYPE_META: Record<ColumnType, { icon: LucideIcon; label: string; className: string }> = {
  string: { icon: Type, label: 'text', className: 'text-muted-foreground' },
  category: { icon: Tags, label: 'category', className: 'text-[oklch(0.6_0.15_320)]' },
  integer: { icon: Hash, label: 'integer', className: 'text-info' },
  decimal: { icon: Percent, label: 'decimal', className: 'text-info' },
  boolean: { icon: ToggleLeft, label: 'boolean', className: 'text-warning' },
  date: { icon: Calendar, label: 'date', className: 'text-success' },
  email: { icon: AtSign, label: 'email', className: 'text-brand' },
};

export function ColumnTypeIcon({ type, className }: { type: ColumnType; className?: string }) {
  const { icon: Icon, className: tone } = TYPE_META[type] ?? { icon: Binary, className: '' };
  return <Icon aria-hidden className={cn('size-3.5 shrink-0', tone, className)} />;
}

export function ColumnTypeBadge({ type }: { type: ColumnType }) {
  return (
    <Badge variant="outline" className="gap-1 font-mono text-[10.5px] font-normal">
      <ColumnTypeIcon type={type} className="size-3" />
      {TYPE_META[type]?.label ?? type}
    </Badge>
  );
}

export function FormatIcon({ format, className }: { format: DatasetFormat; className?: string }) {
  const Icon = format === 'xlsx' || format === 'xls' ? FileSpreadsheet : FileText;
  return (
    <span
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-lg border border-border',
        format === 'xlsx' || format === 'xls' ? 'bg-success-soft text-success' : 'bg-info-soft text-info',
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

export function SourceBadge({ source }: { source: DatasetSource }) {
  if (source === 'transformed') return <Badge variant="success">clean</Badge>;
  if (source === 'sample') return <Badge variant="outline">sample</Badge>;
  return <Badge variant="brand">uploaded</Badge>;
}
