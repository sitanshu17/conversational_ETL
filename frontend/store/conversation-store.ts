import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { STORAGE_KEYS } from '@/lib/config';
import { createId, truncate } from '@/lib/utils';
import type { Conversation, EtlUIMessage, Feedback } from '@/types/chat';

interface CreateConversationInput {
  id?: string;
  title?: string;
  datasetId?: string | null;
  messages?: EtlUIMessage[];
}

interface ConversationState {
  conversations: Record<string, Conversation>;
  createConversation: (input?: CreateConversationInput) => Conversation;
  setMessages: (id: string, messages: EtlUIMessage[]) => void;
  renameConversation: (id: string, title: string) => void;
  /** Applies a generated title unless the user has already renamed the conversation. */
  setAutoTitle: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
  duplicateConversation: (id: string) => string | null;
  setConversationDataset: (id: string, datasetId: string | null) => void;
  setFeedback: (id: string, messageId: string, feedback: Feedback | null) => void;
  clearAll: () => void;
}

export const NEW_CHAT_TITLE = 'New chat';

export function titleFromPrompt(prompt: string) {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  return clean ? truncate(clean.charAt(0).toUpperCase() + clean.slice(1), 48) : NEW_CHAT_TITLE;
}

export const useConversationStore = create<ConversationState>()(
  persist(
    (set, get) => ({
      conversations: {},

      createConversation: (input = {}) => {
        const now = Date.now();
        const conversation: Conversation = {
          id: input.id ?? createId('c', 16),
          title: input.title ?? NEW_CHAT_TITLE,
          titleSource: 'auto',
          createdAt: now,
          updatedAt: now,
          datasetId: input.datasetId ?? null,
          messages: input.messages ?? [],
          feedback: {},
        };
        set((state) => ({ conversations: { ...state.conversations, [conversation.id]: conversation } }));
        return conversation;
      },

      setMessages: (id, messages) =>
        set((state) => {
          const existing = state.conversations[id];
          if (!existing) return state;
          return {
            conversations: { ...state.conversations, [id]: { ...existing, messages, updatedAt: Date.now() } },
          };
        }),

      renameConversation: (id, title) =>
        set((state) => {
          const existing = state.conversations[id];
          const next = title.trim();
          if (!existing || !next) return state;
          return {
            conversations: { ...state.conversations, [id]: { ...existing, title: next, titleSource: 'user' } },
          };
        }),

      setAutoTitle: (id, title) =>
        set((state) => {
          const existing = state.conversations[id];
          if (!existing || existing.titleSource === 'user') return state;
          return { conversations: { ...state.conversations, [id]: { ...existing, title } } };
        }),

      deleteConversation: (id) =>
        set((state) => {
          const { [id]: _removed, ...rest } = state.conversations;
          return { conversations: rest };
        }),

      duplicateConversation: (id) => {
        const source = get().conversations[id];
        if (!source) return null;
        const copy = get().createConversation({
          title: `${source.title} (copy)`,
          datasetId: source.datasetId,
          messages: structuredClone(source.messages),
        });
        return copy.id;
      },

      setConversationDataset: (id, datasetId) =>
        set((state) => {
          const existing = state.conversations[id];
          if (!existing || existing.datasetId === datasetId) return state;
          return { conversations: { ...state.conversations, [id]: { ...existing, datasetId } } };
        }),

      setFeedback: (id, messageId, feedback) =>
        set((state) => {
          const existing = state.conversations[id];
          if (!existing) return state;
          const next = { ...existing.feedback };
          if (feedback) next[messageId] = feedback;
          else delete next[messageId];
          return { conversations: { ...state.conversations, [id]: { ...existing, feedback: next } } };
        }),

      clearAll: () => set({ conversations: {} }),
    }),
    {
      name: STORAGE_KEYS.conversations,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);

/** Conversations sorted newest-first. */
export function selectConversationList(state: ConversationState) {
  return Object.values(state.conversations).sort((a, b) => b.updatedAt - a.updatedAt);
}
