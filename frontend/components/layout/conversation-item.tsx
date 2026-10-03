'use client';

import { Copy, Ellipsis, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type KeyboardEvent } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { disposeChat } from '@/lib/chat/chat-registry';
import { cn } from '@/lib/utils';
import { useChatActivityStore } from '@/store/chat-activity-store';
import { useConversationStore } from '@/store/conversation-store';
import type { Conversation } from '@/types/chat';

export function ConversationItem({
  conversation,
  active,
  onNavigate,
}: {
  conversation: Conversation;
  active: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const streaming = useChatActivityStore((state) => state.status[conversation.id] !== undefined);
  const { renameConversation, duplicateConversation, deleteConversation } = useConversationStore.getState();

  const commitRename = () => {
    const value = inputRef.current?.value.trim();
    if (value && value !== conversation.title) renameConversation(conversation.id, value);
    setEditing(false);
  };

  const onRenameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') commitRename();
    if (event.key === 'Escape') setEditing(false);
  };

  const onDelete = () => {
    disposeChat(conversation.id);
    deleteConversation(conversation.id);
    if (active) router.push('/');
    toast.success('Conversation deleted');
  };

  const onDuplicate = () => {
    const id = duplicateConversation(conversation.id);
    if (id) {
      router.push(`/chat/${id}`);
      onNavigate?.();
    }
  };

  return (
    <li className="group/item relative">
      {editing ? (
        <input
          ref={inputRef}
          autoFocus
          defaultValue={conversation.title}
          onBlur={commitRename}
          onKeyDown={onRenameKeyDown}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Conversation title"
          className="h-9 w-full rounded-lg border border-ring bg-background px-2.5 text-sm outline-none ring-[3px] ring-ring/20"
        />
      ) : (
        <Link
          href={`/chat/${conversation.id}`}
          onClick={onNavigate}
          onDoubleClick={() => setEditing(true)}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm transition-colors',
            active
              ? 'bg-sidebar-accent font-medium text-foreground'
              : 'text-sidebar-foreground/85 hover:bg-sidebar-accent/70 hover:text-foreground',
          )}
        >
          {streaming ? <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-brand" aria-label="Responding" /> : null}
          <span
            className={cn(
              'min-w-0 flex-1 truncate',
              '[mask-image:linear-gradient(to_right,black_85%,transparent)] group-hover/item:[mask-image:linear-gradient(to_right,black_70%,transparent)]',
              (active || menuOpen) && '[mask-image:linear-gradient(to_right,black_70%,transparent)]',
            )}
          >
            {conversation.title}
          </span>
        </Link>
      )}

      {!editing ? (
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger
            aria-label={`Options for ${conversation.title}`}
            className={cn(
              'absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:bg-background/60 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none data-[state=open]:opacity-100',
              active ? 'opacity-100' : 'opacity-0 group-hover/item:opacity-100 max-md:opacity-100',
            )}
          >
            <Ellipsis className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="bottom" className="w-44">
            <DropdownMenuItem onSelect={() => setEditing(true)}>
              <Pencil /> Rename
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onDuplicate}>
              <Copy /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirmOpen(true)}>
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete conversation?"
        description={`“${conversation.title}” and its generated SQL, plans, and previews will be removed. Datasets are not affected.`}
        onConfirm={onDelete}
      />
    </li>
  );
}
