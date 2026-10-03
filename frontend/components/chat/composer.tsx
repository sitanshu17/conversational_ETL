'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Code2, Database, LoaderCircle, Paperclip, Square, Upload, Workflow, X, ChartColumn } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { FormatIcon } from '@/components/datasets/dataset-meta';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useActiveDataset, useDatasets } from '@/hooks/use-datasets';
import { FOCUS_COMPOSER_EVENT } from '@/lib/chat/events';
import { ACCEPT_ATTRIBUTE, COMPOSER_ACTIONS } from '@/lib/config';
import { formatCompact } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDatasetStore } from '@/store/dataset-store';

const MAX_HEIGHT = 240;

const ACTION_ICONS = { upload: Upload, sql: Code2, analyze: ChartColumn, workflow: Workflow } as const;

export interface ComposerHandle {
  focus: () => void;
  setValue: (value: string) => void;
}

interface ComposerProps {
  onSend: (text: string) => void;
  onStop?: () => void;
  onUpload: (file: File) => void;
  streaming?: boolean;
  uploading?: boolean;
  autoFocus?: boolean;
  /** Show the "supported actions" row beneath the input. */
  showActions?: boolean;
  placeholder?: string;
  className?: string;
  ref?: Ref<ComposerHandle>;
}

export function Composer({
    ref,
    onSend,
    onStop,
    onUpload,
    streaming = false,
    uploading = false,
    autoFocus = false,
    showActions = true,
    placeholder = 'Ask anything about your data...',
    className,
}: ComposerProps) {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const activeDataset = useActiveDataset();
  const canSend = value.trim().length > 0 && !streaming;

  const focus = useCallback(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.focus();
    element.setSelectionRange(element.value.length, element.value.length);
  }, []);

  useImperativeHandle(ref, () => ({ focus, setValue: (next) => { setValue(next); requestAnimationFrame(focus); } }), [focus]);

  // Auto-grow up to MAX_HEIGHT, then scroll.
  useLayoutEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = '0px';
    element.style.height = `${Math.min(element.scrollHeight, MAX_HEIGHT)}px`;
    element.style.overflowY = element.scrollHeight > MAX_HEIGHT ? 'auto' : 'hidden';
  }, [value]);

  useEffect(() => {
    if (autoFocus && window.matchMedia('(pointer: fine)').matches) focus();
    const onFocusRequest = () => requestAnimationFrame(focus);
    window.addEventListener(FOCUS_COMPOSER_EVENT, onFocusRequest);
    return () => window.removeEventListener(FOCUS_COMPOSER_EVENT, onFocusRequest);
  }, [autoFocus, focus]);

  const submit = () => {
    if (!canSend) return;
    onSend(value.trim());
    setValue('');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
    if (event.key === 'Escape' && streaming) onStop?.();
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onUpload(file);
    event.target.value = '';
  };

  const runAction = (id: (typeof COMPOSER_ACTIONS)[number]['id']) => {
    const action = COMPOSER_ACTIONS.find((item) => item.id === id);
    if (id === 'upload') return fileRef.current?.click();
    if (action && 'prompt' in action) {
      setValue(action.prompt);
      requestAnimationFrame(focus);
    }
  };

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) focus();
        }}
        className="group/composer relative flex cursor-text flex-col rounded-[26px] border border-border bg-surface-raised shadow-[0_2px_12px_-4px_rgb(0_0_0/0.08)] transition-[border-color,box-shadow] focus-within:border-border-strong focus-within:shadow-[0_4px_20px_-6px_rgb(0_0_0/0.14)] dark:bg-surface"
      >
        <AnimatePresence initial={false}>
          {activeDataset ? (
            <motion.div
              key={activeDataset.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden px-3 pt-3"
            >
              <DatasetChip />
            </motion.div>
          ) : null}
        </AnimatePresence>

        <label htmlFor="composer-input" className="sr-only">
          Message
        </label>
        <textarea
          id="composer-input"
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="scrollbar-thin block w-full resize-none bg-transparent px-5 pt-3.5 pb-1 text-[15px] leading-6 outline-none placeholder:text-subtle-foreground"
        />

        <div className="flex items-center gap-1 px-2.5 pt-1 pb-2.5">
          <SimpleTooltip label="Upload CSV, TSV, or Excel">
            <Button
              variant="subtle"
              size="icon-sm"
              className="rounded-full"
              aria-label="Upload file"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? <LoaderCircle className="animate-spin" /> : <Paperclip />}
            </Button>
          </SimpleTooltip>
          <DatasetAttachButton />
          <input ref={fileRef} type="file" accept={ACCEPT_ATTRIBUTE} className="hidden" onChange={onFileChange} />

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-[11px] text-subtle-foreground sm:inline">
              <kbd className="font-sans">Shift</kbd> + <kbd className="font-sans">Enter</kbd> for new line
            </span>
            {streaming ? (
              <SimpleTooltip label="Stop generating" shortcut="Esc">
                <Button size="icon-sm" className="rounded-full" aria-label="Stop generating" onClick={onStop}>
                  <Square className="size-3 fill-current" />
                </Button>
              </SimpleTooltip>
            ) : (
              <SimpleTooltip label="Send" shortcut="↵">
                <Button type="submit" size="icon-sm" className="rounded-full" aria-label="Send message" disabled={!canSend}>
                  <ArrowUp className="size-4" strokeWidth={2.5} />
                </Button>
              </SimpleTooltip>
            )}
          </div>
        </div>
      </form>

      {showActions ? (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {COMPOSER_ACTIONS.map((action) => {
            const Icon = ACTION_ICONS[action.id];
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => runAction(action.id)}
                className="flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Icon className="size-3.5" />
                {action.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function DatasetChip() {
  const activeDataset = useActiveDataset();
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);
  if (!activeDataset) return null;

  return (
    <div className="inline-flex max-w-full items-center gap-2 rounded-xl border border-border bg-background py-1 pr-1 pl-1.5">
      <FormatIcon format={activeDataset.format} className="size-6 rounded-md [&_svg]:size-3.5" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-[13px] font-medium">{activeDataset.name}</span>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {formatCompact(activeDataset.rowCount)} rows · {activeDataset.columnCount} columns
        </span>
      </span>
      <button
        type="button"
        aria-label="Detach dataset"
        onClick={() => setActiveDataset(null)}
        className="ml-1 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

function DatasetAttachButton() {
  const [open, setOpen] = useState(false);
  const { data: datasets = [] } = useDatasets();
  const activeId = useDatasetStore((state) => state.activeDatasetId);
  const setActiveDataset = useDatasetStore((state) => state.setActiveDataset);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <SimpleTooltip label="Attach dataset">
        <PopoverTrigger asChild>
          <Button variant="subtle" size="icon-sm" className="rounded-full" aria-label="Attach dataset">
            <Database />
          </Button>
        </PopoverTrigger>
      </SimpleTooltip>
      <PopoverContent align="start" side="top" className="w-72 p-1.5">
        <p className="px-2 pt-1 pb-2 text-xs font-medium text-muted-foreground">Attach a dataset to this conversation</p>
        {datasets.length === 0 ? (
          <p className="px-2 pb-2 text-sm text-muted-foreground">No datasets yet — upload one with the paperclip.</p>
        ) : (
          <ul className="scrollbar-thin flex max-h-64 flex-col gap-0.5 overflow-y-auto">
            {datasets.map((dataset) => (
              <li key={dataset.id}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDataset(dataset.id);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent',
                    dataset.id === activeId && 'bg-accent',
                  )}
                >
                  <FormatIcon format={dataset.format} className="size-7" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{dataset.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatCompact(dataset.rowCount)} rows · {dataset.columnCount} cols
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
