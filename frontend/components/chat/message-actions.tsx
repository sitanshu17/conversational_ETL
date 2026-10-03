'use client';

import { Check, Copy, RefreshCw, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCopyToClipboard } from '@/hooks/use-copy';
import { MODELS } from '@/lib/config';
import { formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Feedback } from '@/types/chat';

export function AssistantActions({
  text,
  feedback,
  onFeedback,
  onRegenerate,
  modelId,
  createdAt,
  visible,
}: {
  text: string;
  feedback?: Feedback;
  onFeedback: (value: Feedback | null) => void;
  onRegenerate?: () => void;
  modelId?: string;
  createdAt?: number;
  /** Always visible for the latest message; hover-revealed for older ones. */
  visible: boolean;
}) {
  const { copied, copy } = useCopyToClipboard();
  const model = MODELS.find((item) => item.id === modelId);

  return (
    <div
      className={cn(
        'mt-1 flex items-center gap-0.5 transition-opacity',
        visible ? 'opacity-100' : 'opacity-0 group-hover/message:opacity-100 focus-within:opacity-100 max-md:opacity-100',
      )}
    >
      <SimpleTooltip label={copied ? 'Copied' : 'Copy'}>
        <Button variant="subtle" size="icon-xs" aria-label="Copy response" onClick={() => copy(text)}>
          {copied ? <Check className="text-success" /> : <Copy />}
        </Button>
      </SimpleTooltip>
      <SimpleTooltip label="Good response">
        <Button
          variant="subtle"
          size="icon-xs"
          aria-label="Good response"
          aria-pressed={feedback === 'up'}
          onClick={() => onFeedback(feedback === 'up' ? null : 'up')}
        >
          <ThumbsUp className={cn(feedback === 'up' && 'fill-current text-foreground')} />
        </Button>
      </SimpleTooltip>
      <SimpleTooltip label="Bad response">
        <Button
          variant="subtle"
          size="icon-xs"
          aria-label="Bad response"
          aria-pressed={feedback === 'down'}
          onClick={() => onFeedback(feedback === 'down' ? null : 'down')}
        >
          <ThumbsDown className={cn(feedback === 'down' && 'fill-current text-foreground')} />
        </Button>
      </SimpleTooltip>
      {onRegenerate ? (
        <SimpleTooltip label="Regenerate">
          <Button variant="subtle" size="icon-xs" aria-label="Regenerate response" onClick={onRegenerate}>
            <RefreshCw />
          </Button>
        </SimpleTooltip>
      ) : null}
      {model || createdAt ? (
        <span className="ml-2 text-[11px] text-subtle-foreground">
          {model?.name}
          {model && createdAt ? ' · ' : ''}
          {createdAt ? <time dateTime={new Date(createdAt).toISOString()}>{formatTime(createdAt)}</time> : null}
        </span>
      ) : null}
    </div>
  );
}
