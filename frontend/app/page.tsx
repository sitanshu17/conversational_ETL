'use client';

import { KeyboardEvent, useEffect, useState } from 'react';
import styles from './page.module.css';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000';

const quickPrompts = [
  'Create an image or sticker',
  'Write or edit',
  'Search the web',
];

type Message = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
};

export default function Home() {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [datasetId, setDatasetId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const fetchFirstDataset = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/datasets?limit=10`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!response.ok) {
          return;
        }

        const payload = await response.json();
        const firstDataset = payload?.data?.[0];

        if (firstDataset?.id) {
          setDatasetId(firstDataset.id);
        }
      } catch (error) {
        console.error('Failed to fetch dataset list:', error);
      }
    };

    fetchFirstDataset();
  }, []);

  const formatStatusText = (text: string) =>
    text
      .replace(/\s+/g, ' ')
      .trim();

  const sendPrompt = async (nextPrompt: string) => {
    const trimmed = nextPrompt.trim();
    if (!trimmed || isLoading) {
      return;
    }

    const activeDatasetId = datasetId ?? process.env.NEXT_PUBLIC_DEFAULT_DATASET_ID ?? null;

    if (!activeDatasetId) {
      setErrorMessage(formatStatusText('No dataset is available yet. Upload a dataset through the backend first.'));
      return;
    }

    const userMessage: Message = {
      id: Date.now(),
      role: 'user',
      content: trimmed,
    };

    setMessages((currentMessages) => [...currentMessages, userMessage]);
    setPrompt('');
    setIsLoading(true);
    setErrorMessage('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/ask-question`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          datasetId: activeDatasetId,
          question: trimmed,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.error?.message ?? 'Unable to generate a response.');
      }

      const assistantReply = payload?.data?.generated_sql || payload?.data?.question || 'No response returned from the API.';
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: formatStatusText(assistantReply),
        },
      ]);
      setErrorMessage('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong.';
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: Date.now() + 2,
          role: 'assistant',
          content: formatStatusText(message),
        },
      ]);
      setErrorMessage(formatStatusText(message));
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendPrompt(prompt);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.userBadge}>hi</div>
      <div className={styles.centerPanel}>
        <h1 className={styles.heading}>AI powered conversational data</h1>

        <div className={styles.transcript}>
          {messages.map((message) => (
            <div
              key={message.id}
              className={`${styles.chatBubble} ${message.role === 'user' ? styles.userBubble : styles.assistantBubble}`}
            >
              {message.content}
            </div>
          ))}
        </div>

        <div className={styles.promptShell}>
          <div className={styles.promptRow}>
            <button type="button" className={styles.plusButton} aria-label="New prompt">
              +
            </button>

            <input
              type="text"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything"
              className={styles.promptInput}
              aria-label="Ask anything"
            />

            <div className={styles.rightActions}>
              <button type="button" className={styles.secondaryAction} aria-label="Think">
                Think
              </button>
              <button type="button" className={styles.micButton} aria-label="Voice input">
                <span className={styles.micBars}>
                  <span />
                  <span />
                  <span />
                </span>
              </button>
              <button
                type="button"
                className={styles.sendButton}
                onClick={() => void sendPrompt(prompt)}
                aria-label="Send prompt"
                disabled={isLoading}
              >
                ⏎
              </button>
            </div>
          </div>
        </div>

        {errorMessage ? <p className={styles.status}>{errorMessage}</p> : null}
      </div>
    </div>
  );
}
