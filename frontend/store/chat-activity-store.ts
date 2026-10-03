import { create } from 'zustand';

/** Ephemeral per-chat progress labels streamed as transient `data-status` parts. */
interface ChatActivityState {
  status: Record<string, string | undefined>;
  setStatus: (chatId: string, label: string | undefined) => void;
}

export const useChatActivityStore = create<ChatActivityState>()((set) => ({
  status: {},
  setStatus: (chatId, label) => set((state) => ({ status: { ...state.status, [chatId]: label } })),
}));
