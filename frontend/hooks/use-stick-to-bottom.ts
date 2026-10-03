'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const THRESHOLD = 72;

/**
 * Keeps a scroll container pinned to the bottom while content streams in,
 * and releases the pin as soon as the user scrolls up.
 */
export function useStickToBottom<TScroll extends HTMLElement = HTMLDivElement, TContent extends HTMLElement = HTMLDivElement>() {
  const scrollRef = useRef<TScroll>(null);
  const contentRef = useRef<TContent>(null);
  const stick = useRef(true);
  const lastTop = useRef(0);
  const [atBottom, setAtBottom] = useState(true);

  useEffect(() => {
    const scroller = scrollRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return;

    const onScroll = () => {
      const distance = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      const nearBottom = distance < THRESHOLD;
      if (scroller.scrollTop < lastTop.current - 4 && !nearBottom) stick.current = false;
      if (nearBottom) stick.current = true;
      lastTop.current = scroller.scrollTop;
      setAtBottom(nearBottom);
    };

    const observer = new ResizeObserver(() => {
      if (stick.current) scroller.scrollTop = scroller.scrollHeight;
    });

    scroller.scrollTop = scroller.scrollHeight;
    scroller.addEventListener('scroll', onScroll, { passive: true });
    observer.observe(content);
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    stick.current = true;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior });
  }, []);

  return { scrollRef, contentRef, atBottom, scrollToBottom };
}
