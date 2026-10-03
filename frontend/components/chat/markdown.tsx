'use client';

import { memo, isValidElement, type ReactElement, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';
import { CodeBlock } from './code-block';

function textContent(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textContent).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textContent(node.props.children);
  return '';
}

const components: Components = {
  pre({ children }) {
    const child = Array.isArray(children) ? children[0] : children;
    if (isValidElement(child)) {
      const { className, children: code } = (child as ReactElement<{ className?: string; children?: ReactNode }>).props;
      const language = /language-([\w-]+)/.exec(className ?? '')?.[1] ?? '';
      return <CodeBlock code={textContent(code)} language={language} />;
    }
    return <pre>{children}</pre>;
  },
  a({ href = '', children }) {
    const isApi = href.startsWith('/api/');
    const external = /^https?:\/\//.test(href);
    return (
      <a href={href} download={isApi ? '' : undefined} target={external ? '_blank' : undefined} rel={external ? 'noreferrer noopener' : undefined}>
        {children}
      </a>
    );
  },
  table({ children }) {
    return (
      <div className="scrollbar-thin my-4 overflow-x-auto rounded-xl border border-border">
        <table>{children}</table>
      </div>
    );
  },
};

export const Markdown = memo(
  function Markdown({ children, streaming = false, className }: { children: string; streaming?: boolean; className?: string }) {
    return (
      <div className={cn('prose-chat', className)} data-streaming={streaming || undefined}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
          {children}
        </ReactMarkdown>
      </div>
    );
  },
  (previous, next) => previous.children === next.children && previous.streaming === next.streaming,
);
