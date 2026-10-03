'use client';

import { useEffect, useRef } from 'react';

export interface Hotkey {
  /** `KeyboardEvent.key`, case-insensitive (e.g. "o", "/", "b"). */
  key: string;
  /** ⌘ on macOS, Ctrl elsewhere. */
  mod?: boolean;
  shift?: boolean;
  /** Fire even when focus is inside an input or textarea. */
  allowInInput?: boolean;
  handler: (event: KeyboardEvent) => void;
}

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function useHotkeys(hotkeys: Hotkey[]) {
  const ref = useRef(hotkeys);
  useEffect(() => {
    ref.current = hotkeys;
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      for (const hotkey of ref.current) {
        const mod = event.metaKey || event.ctrlKey;
        if (event.key.toLowerCase() !== hotkey.key.toLowerCase()) continue;
        if (Boolean(hotkey.mod) !== mod) continue;
        if (Boolean(hotkey.shift) !== event.shiftKey) continue;
        if (!hotkey.allowInInput && !hotkey.mod && isEditable(event.target)) continue;
        event.preventDefault();
        hotkey.handler(event);
        return;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
