// src/features/chat/Markdown.tsx — assistant markdown (docs/ai-elements.md §4.6).
// Streamdown + KaTeX math + mermaid + shadcn Code Block via `components.code`,
// `typeset typeset-nini`, highlighter bold, external links and the `[S1]`
// citation seam (Inline Citation lands in Task 6.3).
import { createContext, useContext } from 'react'
import {
  Streamdown,
  defaultComponents,
  useIsCodeFenceIncomplete,
  type ExtraProps,
  type MermaidErrorComponentProps,
  type MermaidOptions,
  type StreamdownTranslations,
} from 'streamdown'
import { math } from '@streamdown/math'
import { mermaid } from '@streamdown/mermaid'
import { cn } from 'cn'
import { Highlight } from '@/components/brand/Highlight'
import { Button } from '@/components/ui/button'
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from '@/components/ui/code-block'
import { copy } from '@/copy'
import { useHighlightedCode } from '@/hooks/use-highlighted-code'

export type MarkdownAccent = 0 | 1 | 2

export type MarkdownProps = {
  text: string
  streaming?: boolean
  accent?: MarkdownAccent
  className?: string
}

const MarkdownAccentContext = createContext<MarkdownAccent>(0)

const plugins = { math, mermaid }

const translations: Partial<StreamdownTranslations> = {
  mermaidAriaLabel: copy.markdown.mermaidLabel,
  copyCode: copy.markdown.copyCode,
  copied: copy.markdown.copied,
}

/** `[S1]` → `[S1](#cite-S1)` outside fenced and inline code (seam for Task 6.3). */
function linkifyCitations(text: string): string {
  if (!text.includes('[S')) return text

  let output = ''
  let index = 0
  let inFence = false
  let fenceMarker = ''
  let inInlineCode = false

  while (index < text.length) {
    const rest = text.slice(index)
    if (!inInlineCode && (rest.startsWith('```') || rest.startsWith('~~~'))) {
      const marker = rest.slice(0, 3)
      if (!inFence) {
        inFence = true
        fenceMarker = marker
      } else if (marker === fenceMarker) {
        inFence = false
      }
      output += marker
      index += 3
      continue
    }

    const char = text[index]
    if (!inFence && char === '`') {
      inInlineCode = !inInlineCode
      output += char
      index += 1
      continue
    }

    if (!inFence && !inInlineCode && char === '[') {
      const match = /^\[(S\d+)\]/.exec(rest)
      if (match) {
        output += `[${match[1]}](#cite-${match[1]})`
        index += match[0].length
        continue
      }
    }

    output += char
    index += 1
  }

  return output
}

function MarkdownStrong({ children }: React.ComponentProps<'strong'> & ExtraProps) {
  const accent = useContext(MarkdownAccentContext)
  return <Highlight colorIndex={accent}>{children}</Highlight>
}

function MarkdownLink({
  href,
  title,
  className,
  children,
}: React.ComponentProps<'a'> & ExtraProps) {
  if (href?.startsWith('#cite-')) {
    const ref = href.slice('#cite-'.length)
    // Seam (Task 6.3): render the AI Elements Inline Citation HoverCard here
    // using the message's `source-document` parts.
    return (
      <sup
        data-citation-ref={ref}
        className="mx-0.5 font-mono text-[0.72em] font-semibold text-primary"
      >
        {children ?? ref}
      </sup>
    )
  }

  return (
    <a
      href={href}
      title={title}
      target="_blank"
      rel="noreferrer"
      className={cn('break-words [overflow-wrap:anywhere]', className)}
    >
      {children}
      <span className="sr-only"> ({copy.markdown.newTab})</span>
    </a>
  )
}

function MarkdownCodeBlock({ code, language }: { code: string; language: string }) {
  // True while the closing fence has not arrived yet.
  const incomplete = useIsCodeFenceIncomplete()
  const lines = useHighlightedCode(code, language)
  const languageLabel = language.trim().toLowerCase() || copy.markdown.plainCode

  return (
    <CodeBlock className="not-typeset max-w-full">
      <CodeBlockHeader>
        <CodeBlockTitle>{languageLabel}</CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton
            value={code}
            disabled={incomplete}
            aria-label={incomplete ? copy.markdown.copyLocked : copy.markdown.copyCode}
          />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent>
        {lines.map((line, index) => (
          <CodeBlockLine key={index}>{line}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  )
}

const DefaultCode = defaultComponents.code

function MarkdownMermaid({ code }: { code: string }) {
  const incomplete = useIsCodeFenceIncomplete()

  // While the fence is still open show the Code Block; once it closes let
  // Streamdown's mermaid plugin path render the diagram.
  if (incomplete) {
    return <MarkdownCodeBlock code={code} language="mermaid" />
  }

  return (
    <div className="not-typeset max-w-full overflow-x-auto" data-slot="mermaid">
      <DefaultCode data-block="true" className="language-mermaid">
        {code}
      </DefaultCode>
    </div>
  )
}

function MarkdownCode({
  className,
  children,
  ...props
}: React.ComponentProps<'code'> & ExtraProps) {
  // Streamdown sets `data-block` on fenced code only; everything else is inline.
  if (!('data-block' in props)) {
    return (
      <code
        className={cn('rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.9em]', className)}
      >
        {children}
      </code>
    )
  }

  const code = typeof children === 'string' ? children : ''
  const language = /language-(\S+)/.exec(className ?? '')?.[1] ?? ''

  if (language.toLowerCase() === 'mermaid') {
    return <MarkdownMermaid code={code} />
  }

  return <MarkdownCodeBlock code={code} language={language} />
}

const markdownComponents = {
  code: MarkdownCode,
  a: MarkdownLink,
  strong: MarkdownStrong,
}

function MermaidError({ retry }: MermaidErrorComponentProps) {
  return (
    <div
      role="alert"
      className="flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{copy.markdown.mermaidError}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        onClick={retry}
      >
        {copy.markdown.mermaidRetry}
      </Button>
    </div>
  )
}

const mermaidOptions: MermaidOptions = { errorComponent: MermaidError }

export function Markdown({
  text,
  streaming = false,
  accent = 0,
  className,
}: MarkdownProps) {
  return (
    <MarkdownAccentContext.Provider value={accent}>
      <div
        data-slot="markdown"
        data-accent={accent}
        className={cn('typeset typeset-nini min-w-0 max-w-full', className)}
      >
        <Streamdown
          className="min-w-0 [&_p]:[overflow-wrap:anywhere] [&_li]:[overflow-wrap:anywhere]"
          plugins={plugins}
          components={markdownComponents}
          parseIncompleteMarkdown
          isAnimating={streaming}
          controls={false}
          translations={translations}
          mermaid={mermaidOptions}
        >
          {linkifyCitations(text)}
        </Streamdown>
      </div>
    </MarkdownAccentContext.Provider>
  )
}
