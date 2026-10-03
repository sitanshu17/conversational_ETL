import { APP_NAME } from '@/lib/config';
import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-[28%] bg-linear-135 from-[oklch(0.62_0.2_277)] to-[oklch(0.6_0.2_320)]',
        className,
      )}
    >
      <svg viewBox="0 0 32 32" className="size-full">
        <path d="M9 10.5h14M11.5 16h9M14 21.5h4" stroke="white" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-tight">{APP_NAME}</span>
    </span>
  );
}
