'use client';

import { MessageSquareDashed, SquarePen } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useHasHydrated } from '@/hooks/use-hydration';
import { APP_NAME } from '@/lib/config';
import { useConversationStore } from '@/store/conversation-store';
import { ChatView } from './chat-view';

export function ChatScreen({ chatId }: { chatId: string }) {
  const hydrated = useHasHydrated(useConversationStore);
  const title = useConversationStore((state) => state.conversations[chatId]?.title);

  if (!hydrated) {
    return (
      <div className="mx-auto flex w-full max-w-[52rem] flex-1 flex-col gap-6 px-4 pt-8 md:px-8">
        <Skeleton className="ml-auto h-11 w-2/5 rounded-3xl" />
        <div className="flex flex-col gap-2.5">
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    );
  }

  if (title === undefined) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <MessageSquareDashed className="size-6" />
        </span>
        <div>
          <h1 className="text-lg font-semibold">Conversation not found</h1>
          <p className="mt-1 text-sm text-muted-foreground">It may have been deleted, or it was created in another browser.</p>
        </div>
        <Button asChild>
          <Link href="/">
            <SquarePen /> Start a new chat
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <title>{`${title} · ${APP_NAME}`}</title>
      <ChatView chatId={chatId} />
    </>
  );
}
