'use client';

import { Check, Copy } from 'lucide-react';
import { Highlight, type PrismTheme } from 'prism-react-renderer';
import { memo } from 'react';
import { useCopyToClipboard } from '@/hooks/use-copy';
import { cn } from '@/lib/utils';

/** Prism theme driven by CSS variables so one theme serves light and dark mode. */
export const codeTheme: PrismTheme = {
  plain: { color: 'var(--code-fg)', backgroundColor: 'transparent' },
  styles: [
    { types: ['comment', 'prolog', 'doctype', 'cdata'], style: { color: 'var(--code-comment)', fontStyle: 'italic' } },
    { types: ['keyword', 'builtin', 'important', 'atrule', 'selector'], style: { color: 'var(--code-keyword)' } },
    { types: ['string', 'char', 'attr-value', 'regex', 'inserted', 'template-string'], style: { color: 'var(--code-string)' } },
    { types: ['number', 'boolean', 'constant', 'symbol'], style: { color: 'var(--code-number)' } },
    { types: ['function', 'class-name', 'tag', 'property', 'variable'], style: { color: 'var(--code-function)' } },
    { types: ['operator', 'entity', 'url'], style: { color: 'var(--code-operator)' } },
    { types: ['punctuation'], style: { color: 'var(--code-punctuation)' } },
  ],
};

const LANGUAGE_ALIASES: Record<string, string> = { py: 'python', ts: 'tsx', typescript: 'tsx', js: 'javascript', sh: 'bash', shell: 'bash' };

export const HighlightedCode = memo(function HighlightedCode({
  code,
  language,
  lineNumbers = false,
  className,
}: {
  code: string;
  language: string;
  lineNumbers?: boolean;
  className?: string;
}) {
  return (
    <Highlight code={code.replace(/\n$/, '')} language={LANGUAGE_ALIASES[language] ?? language} theme={codeTheme}>
      {({ tokens, getLineProps, getTokenProps }) => (
        <pre className={cn('font-mono text-[13px] leading-6', className)}>
          <code className="block w-max min-w-full">
            {tokens.map((line, index) => {
              const { key: _lineKey, className: _lineClass, ...lineProps } = getLineProps({ line });
              return (
                <div key={index} {...lineProps} className="flex min-h-6">
                  {lineNumbers ? (
                    <span className="w-8 shrink-0 pr-4 text-right text-subtle-foreground/70 select-none tabular-nums">{index + 1}</span>
                  ) : null}
                  <span className="whitespace-pre">
                    {line.map((token, tokenIndex) => {
                      const { key: _tokenKey, ...tokenProps } = getTokenProps({ token });
                      return <span key={tokenIndex} {...tokenProps} />;
                    })}
                  </span>
                </div>
              );
            })}
          </code>
        </pre>
      )}
    </Highlight>
  );
});

export function CodeBlock({ code, language }: { code: string; language: string }) {
  const { copied, copy } = useCopyToClipboard();

  return (
    <div className="not-prose my-4 overflow-hidden rounded-xl border border-border bg-code">
      <div className="flex h-9 items-center justify-between border-b border-border bg-code-header px-3">
        <span className="font-mono text-xs text-muted-foreground">{language || 'text'}</span>
        <button
          type="button"
          onClick={() => copy(code)}
          className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="scrollbar-thin overflow-x-auto p-4">
        <HighlightedCode code={code} language={language} />
      </div>
    </div>
  );
}
