'use client';

import { motion } from 'framer-motion';
import { Check, Copy, FileSpreadsheet } from 'lucide-react';
import { memo } from 'react';
import { LogoMark } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCopyToClipboard } from '@/hooks/use-copy';
import { formatCompact, formatDateTime, formatTime } from '@/lib/format';
import type { EtlUIMessage, Feedback } from '@/types/chat';
import { AssistantActions } from './message-actions';
import { MessagePart } from './message-parts';
import { TypingIndicator } from './typing-indicator';

export function messageText(message: EtlUIMessage) {
  return message.parts
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n\n')
    .trim();
}

const enter = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.22, ease: 'easeOut' as const } };

export const UserMessage = memo(function UserMessage({ message }: { message: EtlUIMessage }) {
  const text = messageText(message);
  const { copied, copy } = useCopyToClipboard();
  const createdAt = message.metadata?.createdAt;
  const attachment = message.metadata?.attachment;

  return (
    <motion.div {...enter} className="group/message flex flex-col items-end gap-1.5 py-3">
      {attachment ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-success-soft text-success">
            <FileSpreadsheet className="size-4" />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">{attachment.name}</span>
            <span className="text-xs text-muted-foreground">
              {attachment.format.toUpperCase()} · {formatCompact(attachment.rowCount)} rows
            </span>
          </span>
        </div>
      ) : null}
      {text && !attachment ? (
        <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-secondary px-4 py-2.5 text-[15px] leading-7 whitespace-pre-wrap text-secondary-foreground sm:max-w-[75%]">
          {text}
        </div>
      ) : null}
      <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover/message:opacity-100 focus-within:opacity-100">
        {createdAt ? (
          <time dateTime={new Date(createdAt).toISOString()} title={formatDateTime(createdAt)} className="px-1 text-[11px] text-subtle-foreground">
            {formatTime(createdAt)}
          </time>
        ) : null}
        <SimpleTooltip label={copied ? 'Copied' : 'Copy'}>
          <Button variant="subtle" size="icon-xs" aria-label="Copy message" onClick={() => copy(text)}>
            {copied ? <Check className="text-success" /> : <Copy />}
          </Button>
        </SimpleTooltip>
      </div>
    </motion.div>
  );
});

interface AssistantMessageProps {
  message: EtlUIMessage;
  streaming: boolean;
  isLast: boolean;
  statusLabel?: string;
  feedback?: Feedback;
  onFeedback: (messageId: string, value: Feedback | null) => void;
  onRegenerate?: (messageId: string) => void;
  onSuggestion: (text: string) => void;
}

export function AssistantMessage({
  message,
  streaming,
  isLast,
  statusLabel,
  feedback,
  onFeedback,
  onRegenerate,
  onSuggestion,
}: AssistantMessageProps) {
  const lastPart = message.parts[message.parts.length - 1];
  const textStreaming = lastPart?.type === 'text' && lastPart.state === 'streaming';
  const suggestions = message.parts.find((part) => part.type === 'data-suggestions');

  return (
    <motion.div {...enter} className="group/message flex gap-4 py-4">
      <div className="hidden pt-0.5 sm:block">
        <LogoMark className="size-7" />
      </div>
      <div className="min-w-0 flex-1">
        {message.parts.map((part, index) => (
          <MessagePart key={index} part={part} streaming={streaming} />
        ))}

        {streaming && !textStreaming ? <TypingIndicator label={statusLabel} /> : null}

        {!streaming ? (
          <>
            {isLast && suggestions?.type === 'data-suggestions' && suggestions.data.items.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {suggestions.data.items.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onSuggestion(item)}
                    className="rounded-full border border-border bg-background px-3 py-1.5 text-[13px] text-foreground/85 transition-colors hover:border-border-strong hover:bg-accent hover:text-foreground"
                  >
                    {item}
                  </button>
                ))}
              </div>
            ) : null}
            <AssistantActions
              text={messageText(message)}
              feedback={feedback}
              onFeedback={(value) => onFeedback(message.id, value)}
              onRegenerate={isLast && onRegenerate ? () => onRegenerate(message.id) : undefined}
              modelId={message.metadata?.modelId}
              createdAt={message.metadata?.createdAt}
              visible={isLast}
            />
          </>
        ) : null}
      </div>
    </motion.div>
  );
}

export function PendingAssistant({ statusLabel }: { statusLabel?: string }) {
  return (
    <motion.div {...enter} className="flex gap-4 py-4">
      <div className="hidden pt-0.5 sm:block">
        <LogoMark className="size-7 animate-pulse" />
      </div>
      <TypingIndicator label={statusLabel} />
    </motion.div>
  );
}
