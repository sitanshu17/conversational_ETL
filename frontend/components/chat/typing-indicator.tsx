'use client';

import { AnimatePresence, motion } from 'framer-motion';

export function TypingIndicator({ label }: { label?: string }) {
  return (
    <div className="flex h-7 items-center gap-2.5 text-sm text-muted-foreground" role="status" aria-live="polite">
      <span className="flex items-center gap-1" aria-hidden>
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className="size-1.5 rounded-full bg-foreground/60 animate-typing"
            style={{ animationDelay: `${dot * 0.16}s` }}
          />
        ))}
      </span>
      <AnimatePresence mode="wait" initial={false}>
        {label ? (
          <motion.span
            key={label}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="bg-gradient-to-r from-muted-foreground via-foreground/80 to-muted-foreground bg-[length:200%_100%] bg-clip-text text-transparent animate-shimmer"
          >
            {label}
          </motion.span>
        ) : (
          <span className="sr-only">Assistant is typing</span>
        )}
      </AnimatePresence>
    </div>
  );
}
