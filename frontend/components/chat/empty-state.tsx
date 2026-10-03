'use client';

import { motion } from 'framer-motion';
import {
  ChartColumn,
  CloudUpload,
  Code2,
  Eraser,
  ListTree,
  ScatterChart,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useChatActions } from '@/hooks/use-chat-actions';
import { useFileDrop } from '@/hooks/use-file-drop';
import { ACCEPT_ATTRIBUTE, SUGGESTIONS } from '@/lib/config';
import { cn } from '@/lib/utils';
import { Composer } from './composer';
import { DropOverlay } from './drop-overlay';

const SUGGESTION_ICONS: Record<(typeof SUGGESTIONS)[number]['icon'], LucideIcon> = {
  eraser: Eraser,
  scatter: ScatterChart,
  code: Code2,
  workflow: Workflow,
  chart: ChartColumn,
  schema: ListTree,
};

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.1 } },
};
const rise = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const } },
};

export function EmptyState() {
  const { send, uploadFile, isUploading } = useChatActions();
  const { isDragging, dropProps } = useFileDrop((files) => void uploadFile(files[0]), isUploading);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" {...dropProps}>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <motion.div
          variants={stagger}
          initial="hidden"
          animate="show"
          className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center px-4 py-10 md:px-6"
        >
          <motion.div variants={rise} className="mb-8 text-center">
            <h1 className="text-balance text-[28px] font-semibold tracking-tight md:text-[34px]">
              How would you like to transform your data today?
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-balance text-[15px] text-muted-foreground">
              Upload data, ask questions, generate SQL, and build workflows using natural language.
            </p>
          </motion.div>

          <motion.div variants={rise}>
            <Composer
              autoFocus
              uploading={isUploading}
              onSend={(text) => send({ text })}
              onUpload={(file) => void uploadFile(file)}
            />
          </motion.div>

          <motion.div variants={stagger} className="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {SUGGESTIONS.map((suggestion) => {
              const Icon = SUGGESTION_ICONS[suggestion.icon];
              return (
                <motion.button
                  key={suggestion.id}
                  variants={rise}
                  type="button"
                  onClick={() => send({ text: suggestion.prompt })}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  className="group flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5 text-left transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-sm"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors group-hover:bg-brand-soft group-hover:text-brand">
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-medium">{suggestion.title}</span>
                    <span className="text-[13px] text-muted-foreground">{suggestion.description}</span>
                  </span>
                </motion.button>
              );
            })}
          </motion.div>

          <motion.div variants={rise} className="mt-6">
            <UploadDropzone onFile={(file) => void uploadFile(file)} uploading={isUploading} highlighted={isDragging} />
          </motion.div>
        </motion.div>
      </div>
      <DropOverlay visible={isDragging} />
    </div>
  );
}

/** Visual drop target; drops are handled by the page-wide handler in EmptyState. */
function UploadDropzone({
  onFile,
  uploading,
  highlighted,
}: {
  onFile: (file: File) => void;
  uploading: boolean;
  highlighted: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={cn(
        'relative flex flex-col items-center gap-4 rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-colors',
        highlighted ? 'border-brand bg-brand-soft' : 'border-border-strong bg-surface/60 hover:border-brand/50',
      )}
    >
      <span className={cn('flex size-12 items-center justify-center rounded-2xl bg-background text-brand shadow-sm', uploading && 'animate-pulse')}>
        <CloudUpload className="size-6" />
      </span>
      <div>
        <p className="text-[15px] font-medium">{uploading ? 'Uploading and profiling…' : 'Drag & drop a data file'}</p>
        <p className="mt-1 text-sm text-muted-foreground">We’ll profile the schema and run a quality check automatically.</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {[
          { label: 'Excel', detail: '.xlsx .xls' },
          { label: 'CSV', detail: '.csv' },
          { label: 'TSV', detail: '.tsv' },
        ].map((format) => (
          <span key={format.label} className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs">
            <span className="font-medium">{format.label}</span>
            <span className="font-mono text-subtle-foreground">{format.detail}</span>
          </span>
        ))}
      </div>
      <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={uploading}>
        Browse files
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = '';
        }}
      />
    </div>
  );
}
