'use client';

import { createContext, useContext } from 'react';
import type { OutgoingMessage } from '@/lib/chat/chat-registry';

export interface ChatContextValue {
  chatId: string;
  /** True while a response is being generated. */
  busy: boolean;
  send: (message: OutgoingMessage) => void;
  /** Plans the user has already asked to run in this conversation. */
  startedPlanIds: ReadonlySet<string>;
}

export const ChatContext = createContext<ChatContextValue | null>(null);

export function useChatContext() {
  return useContext(ChatContext);
}
