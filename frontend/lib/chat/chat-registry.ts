import { Chat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { toast } from 'sonner';
import { createId } from '@/lib/utils';
import { useChatActivityStore } from '@/store/chat-activity-store';
import { useConversationStore } from '@/store/conversation-store';
import { useDatasetStore } from '@/store/dataset-store';
import { usePreferencesStore } from '@/store/preferences-store';
import type { ChatRequestBody, EtlMessageMetadata, EtlUIMessage } from '@/types/chat';

/**
 * Chat instances live outside React so a response keeps streaming when the
 * user navigates between conversations (or from `/` to `/chat/[id]`).
 */
const chats = new Map<string, Chat<EtlUIMessage>>();

const transport = new DefaultChatTransport<EtlUIMessage>({
  api: '/api/chat',
  // Only the latest user message is sent; the server keeps its own context.
  prepareSendMessagesRequest: ({ id, messages, trigger }) => {
    const body: ChatRequestBody = {
      id,
      trigger,
      message: messages[messages.length - 1],
      datasetId: useDatasetStore.getState().activeDatasetId,
      modelId: usePreferencesStore.getState().modelId,
    };
    return { body };
  },
});

function persist(chatId: string, messages: EtlUIMessage[]) {
  useConversationStore.getState().setMessages(chatId, messages);
}

export function getChat(chatId: string): Chat<EtlUIMessage> {
  let chat = chats.get(chatId);
  if (chat) return chat;

  const setStatus = useChatActivityStore.getState().setStatus;
  chat = new Chat<EtlUIMessage>({
    id: chatId,
    messages: useConversationStore.getState().conversations[chatId]?.messages ?? [],
    transport,
    generateId: () => createId('msg', 16),
    onData: (part) => {
      if (part.type === 'data-status') setStatus(chatId, part.data.label);
      if (part.type === 'data-title') {
        const conversation = useConversationStore.getState().conversations[chatId];
        const userTurns = conversation?.messages.filter((message) => message.role === 'user').length ?? 0;
        if (userTurns <= 1) useConversationStore.getState().setAutoTitle(chatId, part.data.title);
      }
    },
    onFinish: ({ messages }) => {
      setStatus(chatId, undefined);
      persist(chatId, messages);
    },
    onError: (error) => {
      setStatus(chatId, undefined);
      persist(chatId, chats.get(chatId)?.messages ?? []);
      toast.error('The response was interrupted', { description: error.message });
    },
  });
  chats.set(chatId, chat);
  return chat;
}

export function disposeChat(chatId: string) {
  const chat = chats.get(chatId);
  if (!chat) return;
  void chat.stop();
  chats.delete(chatId);
}

export interface OutgoingMessage {
  text: string;
  action?: EtlMessageMetadata['action'];
  attachment?: EtlMessageMetadata['attachment'];
}

/** Appends a user message optimistically (persisted immediately) and streams the reply. */
export function sendChatMessage(chatId: string, { text, action, attachment }: OutgoingMessage) {
  const chat = getChat(chatId);
  const message: EtlUIMessage = {
    id: createId('msg', 16),
    role: 'user',
    parts: [{ type: 'text', text }],
    metadata: {
      createdAt: Date.now(),
      datasetId: useDatasetStore.getState().activeDatasetId,
      action,
      attachment,
    },
  };
  persist(chatId, [...chat.messages, message]);
  useConversationStore.getState().setConversationDataset(chatId, message.metadata?.datasetId ?? null);
  useChatActivityStore.getState().setStatus(chatId, 'Thinking…');
  void chat.sendMessage(message);
}

export function regenerateResponse(chatId: string, messageId?: string) {
  useChatActivityStore.getState().setStatus(chatId, 'Thinking…');
  void getChat(chatId).regenerate(messageId ? { messageId } : undefined);
}
