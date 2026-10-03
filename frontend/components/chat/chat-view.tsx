'use client';

import { useChat } from '@ai-sdk/react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, CircleAlert, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useChatActions } from '@/hooks/use-chat-actions';
import { useFileDrop } from '@/hooks/use-file-drop';
import { useStickToBottom } from '@/hooks/use-stick-to-bottom';
import { getChat, regenerateResponse } from '@/lib/chat/chat-registry';
import { useChatActivityStore } from '@/store/chat-activity-store';
import { useConversationStore } from '@/store/conversation-store';
import { useDatasetStore } from '@/store/dataset-store';
import type { Feedback } from '@/types/chat';
import { ChatContext, type ChatContextValue } from './chat-context';
import { AssistantMessage, PendingAssistant, UserMessage } from './chat-message';
import { Composer } from './composer';
import { DropOverlay } from './drop-overlay';

export function ChatView({ chatId }: { chatId: string }) {
  const [chat] = useState(() => getChat(chatId));
  const { messages, status, error, stop, clearError } = useChat({ chat, throttle: 40 });
  const feedback = useConversationStore((state) => state.conversations[chatId]?.feedback);
  const setFeedback = useConversationStore((state) => state.setFeedback);
  const statusLabel = useChatActivityStore((state) => state.status[chatId]);
  const { send, uploadFile, isUploading } = useChatActions(chatId);
  const { scrollRef, contentRef, atBottom, scrollToBottom } = useStickToBottom();

  const busy = status === 'submitted' || status === 'streaming';
  const last = messages[messages.length - 1];

  // Restore the dataset this conversation was working with.
  useEffect(() => {
    const datasetId = useConversationStore.getState().conversations[chatId]?.datasetId;
    if (datasetId) useDatasetStore.getState().setActiveDataset(datasetId);
  }, [chatId]);

  // Follow the user's own new message to the bottom.
  const lastUserId = [...messages].reverse().find((message) => message.role === 'user')?.id;
  useEffect(() => {
    if (lastUserId) scrollToBottom('smooth');
  }, [lastUserId, scrollToBottom]);

  const { isDragging, dropProps } = useFileDrop((files) => void uploadFile(files[0]), isUploading);

  const context = useMemo<ChatContextValue>(
    () => ({
      chatId,
      busy,
      send,
      startedPlanIds: new Set(
        messages.flatMap((message) =>
          message.role === 'user' && message.metadata?.action?.type === 'run-plan' ? [message.metadata.action.planId] : [],
        ),
      ),
    }),
    [chatId, busy, send, messages],
  );

  const onFeedback = (messageId: string, value: Feedback | null) => setFeedback(chatId, messageId, value);
  const onRegenerate = (messageId: string) => {
    clearError();
    regenerateResponse(chatId, messageId);
  };

  return (
    <ChatContext.Provider value={context}>
      <div className="relative flex min-h-0 flex-1 flex-col" {...dropProps}>
        <div ref={scrollRef} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
          <div ref={contentRef} className="mx-auto w-full max-w-[52rem] px-4 pt-4 pb-10 md:px-8">
            {messages.map((message, index) =>
              message.role === 'user' ? (
                <UserMessage key={message.id} message={message} />
              ) : (
                <AssistantMessage
                  key={message.id}
                  message={message}
                  isLast={index === messages.length - 1}
                  streaming={busy && index === messages.length - 1}
                  statusLabel={statusLabel}
                  feedback={feedback?.[message.id]}
                  onFeedback={onFeedback}
                  onRegenerate={busy ? undefined : onRegenerate}
                  onSuggestion={(text) => send({ text })}
                />
              ),
            )}

            {status === 'submitted' && last?.role === 'user' ? <PendingAssistant statusLabel={statusLabel} /> : null}

            {status === 'error' ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="my-4 flex flex-wrap items-center gap-3 rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm"
              >
                <CircleAlert className="size-4 text-danger" />
                <span className="flex-1 text-foreground/90">{error?.message ?? 'Something went wrong.'}</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    clearError();
                    regenerateResponse(chatId);
                  }}
                >
                  <RotateCcw /> Retry
                </Button>
              </motion.div>
            ) : null}
          </div>
        </div>

        <div className="shrink-0 bg-gradient-to-t from-background from-70% to-transparent px-3 pt-2 pb-3 md:px-8">
          <div className="relative mx-auto w-full max-w-[48rem]">
            <AnimatePresence>
              {!atBottom ? (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="pointer-events-none absolute inset-x-0 -top-12 z-10 flex justify-center"
                >
                  <Button
                    variant="outline"
                    size="icon-sm"
                    className="pointer-events-auto rounded-full bg-background shadow-md"
                    aria-label="Scroll to bottom"
                    onClick={() => scrollToBottom()}
                  >
                    <ArrowDown />
                  </Button>
                </motion.div>
              ) : null}
            </AnimatePresence>
            <Composer
              autoFocus
              showActions={false}
              streaming={busy}
              uploading={isUploading}
              onStop={() => void stop()}
              onSend={(text) => send({ text })}
              onUpload={(file) => void uploadFile(file)}
            />
            <p className="mt-2 text-center text-[11px] text-subtle-foreground">
              AI can make mistakes. Review generated SQL and transformations before running them in production.
            </p>
          </div>
        </div>

        <DropOverlay visible={isDragging} />
      </div>
    </ChatContext.Provider>
  );
}
