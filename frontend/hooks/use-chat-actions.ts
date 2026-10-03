'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { toast } from 'sonner';
import { sendChatMessage, type OutgoingMessage } from '@/lib/chat/chat-registry';
import { MAX_UPLOAD_BYTES } from '@/lib/config';
import { formatNumber } from '@/lib/format';
import { titleFromPrompt, useConversationStore } from '@/store/conversation-store';
import { useDatasetStore } from '@/store/dataset-store';
import { useUploadDataset } from './use-datasets';

const SUPPORTED = /\.(csv|tsv|xlsx|xls)$/i;

export function validateUpload(file: File): string | null {
  if (!SUPPORTED.test(file.name)) return `${file.name} isn't supported. Upload a CSV, TSV, or Excel file.`;
  if (file.size > MAX_UPLOAD_BYTES) return `${file.name} is larger than 50 MB.`;
  if (file.size === 0) return `${file.name} is empty.`;
  return null;
}

/**
 * Sending and uploading from anywhere in the workspace. Without a `chatId`
 * a new conversation is created and the router moves to it, ChatGPT-style.
 */
export function useChatActions(chatId?: string) {
  const router = useRouter();
  const upload = useUploadDataset();

  const ensureConversation = useCallback(
    (title: string) => {
      if (chatId) return chatId;
      const conversation = useConversationStore.getState().createConversation({
        title,
        datasetId: useDatasetStore.getState().activeDatasetId,
      });
      return conversation.id;
    },
    [chatId],
  );

  const send = useCallback(
    (message: OutgoingMessage) => {
      const id = ensureConversation(titleFromPrompt(message.text));
      sendChatMessage(id, message);
      if (!chatId) router.push(`/chat/${id}`);
    },
    [chatId, ensureConversation, router],
  );

  const uploadFile = useCallback(
    async (file: File) => {
      const problem = validateUpload(file);
      if (problem) {
        toast.error('Unsupported file', { description: problem });
        return;
      }
      const toastId = toast.loading(`Uploading ${file.name}…`);
      try {
        const dataset = await upload.mutateAsync(file);
        toast.success(`${file.name} uploaded`, {
          id: toastId,
          description: `${formatNumber(dataset.rowCount)} rows · ${dataset.columnCount} columns`,
        });
        send({
          text: `Uploaded ${file.name}`,
          action: { type: 'dataset-uploaded', datasetId: dataset.id },
          attachment: { datasetId: dataset.id, name: file.name, rowCount: dataset.rowCount, format: dataset.format },
        });
      } catch {
        toast.dismiss(toastId);
      }
    },
    [send, upload],
  );

  return { send, uploadFile, isUploading: upload.isPending };
}
