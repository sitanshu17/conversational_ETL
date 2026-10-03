'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { CloudUpload } from 'lucide-react';

export function DropOverlay({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="pointer-events-none absolute inset-2 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-brand bg-background/85 backdrop-blur-sm"
        >
          <motion.div initial={{ scale: 0.96 }} animate={{ scale: 1 }} className="flex flex-col items-center gap-3 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <CloudUpload className="size-7" />
            </span>
            <p className="text-lg font-semibold">Drop to upload</p>
            <p className="text-sm text-muted-foreground">CSV, TSV, or Excel · up to 50 MB</p>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
