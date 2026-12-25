// src/features/chat/Markdown.tsx, assistant markdown (docs/ai-elements.md §4.6).
// Streamdown + KaTeX math + mermaid + shadcn Code Block via `components.code`,
// `typeset typeset-nini` skinned as rough copy pages in `src/styles/markdown.css`
// through `components.*` overrides (headings, lists, quotes, rules, tables,
// images, details), highlighter bold, external links and `[S1]` Inline
// Citation hover cards (HoverCard + Button, tap toggles on touch) built from the
// message's `source-document` parts.
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Streamdown,
  defaultComponents,
  useIsCodeFenceIncomplete,
  type ExtraProps,
  type MermaidErrorComponentProps,
  type MermaidOptions,
  type PluginConfig,
  type StreamdownTranslations,
} from 'streamdown'
import { cn } from 'cn'
import {
  isExternalHref,
  safeMarkdownHref,
  safeMarkdownImageSrc,
} from '@shared/safe-url'
import 'katex/dist/katex.min.css'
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
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card'
import { copy } from '@/copy'
import { useHighlightedCode } from '@/hooks/use-highlighted-code'
import { useIsMobile } from '@/hooks/use-mobile'
import { readSourceMeta, SourceCardBody } from './SourcesLine'
import type { SourceDocumentPart } from './SourcesLine'

export type MarkdownAccent = 0 | 1 | 2

export type MarkdownProps = {
  text: string
  streaming?: boolean
  accent?: MarkdownAccent
  /** The message's `source-document` parts, the only refs that become citations. */
  sources?: readonly SourceDocumentPart[]
  className?: string
}

const MarkdownAccentContext = createContext<MarkdownAccent>(0)
const MarkdownSourceContext = createContext<ReadonlyMap<string, SourceDocumentPart>>(new Map())
const MarkdownMermaidReadyContext = createContext(false)

const DefaultCode = defaultComponents.code
const DefaultLi = defaultComponents.li
const DefaultImage = defaultComponents.img

/** `ExtraProps` carries the markdown AST node; DOM elements must not receive it. */
function splitNode<T extends ExtraProps>(props: T): Omit<T, 'node'> {
  const { node: _node, ...rest } = props
  return rest
}

// Math (KaTeX) and mermaid are heavy: their plugin chunks load only when a
// message actually contains math or a mermaid fence. Non-matching replies pay
// neither download nor parse cost.
const MATH_SYNTAX =
  /(?<!\\)\$\$|\\\(|\\\[|\\begin\{|(?<!\\)\$(?!\s)[^$\n]+\$/
const MERMAID_FENCE = /(?:```|~~~)\s*mermaid\b/i

let mathPluginPromise: Promise<PluginConfig['math']> | null = null
function loadMathPlugin(): Promise<PluginConfig['math']> {
  mathPluginPromise ??= import('@streamdown/math').then((module) => module.math)
  return mathPluginPromise
}

let mermaidPluginPromise: Promise<PluginConfig['mermaid']> | null = null
function loadMermaidPlugin(): Promise<PluginConfig['mermaid']> {
  mermaidPluginPromise ??= import('@streamdown/mermaid').then((module) => module.mermaid)
  return mermaidPluginPromise
}

function useMarkdownPlugins(text: string): {
  plugins: PluginConfig
  mermaidReady: boolean
} {
  const [mathPlugin, setMathPlugin] = useState<PluginConfig['math']>()
  const [mermaidPlugin, setMermaidPlugin] = useState<PluginConfig['mermaid']>()
  const needsMath = MATH_SYNTAX.test(text)
  const needsMermaid = MERMAID_FENCE.test(text)

  useEffect(() => {
    if (!needsMath || mathPlugin) return
    let active = true
    loadMathPlugin()
      .then((plugin) => {
        if (active) setMathPlugin(() => plugin)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [needsMath, mathPlugin])

  useEffect(() => {
    if (!needsMermaid || mermaidPlugin) return
    let active = true
    loadMermaidPlugin()
      .then((plugin) => {
        if (active) setMermaidPlugin(() => plugin)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [needsMermaid, mermaidPlugin])

  const plugins = useMemo<PluginConfig>(() => {
    const next: PluginConfig = {}
    if (mathPlugin) next.math = mathPlugin
    if (mermaidPlugin) next.mermaid = mermaidPlugin
    return next
  }, [mathPlugin, mermaidPlugin])

  return { plugins, mermaidReady: mermaidPlugin !== undefined }
}

const translations: Partial<StreamdownTranslations> = {
  mermaidAriaLabel: copy.markdown.mermaidLabel,
  copyCode: copy.markdown.copyCode,
  copied: copy.markdown.copied,
}

/**
 * `[S1]` → `[S1](#cite-S1)` outside fenced and inline code. MarkdownLink turns
 * `#cite-*` into Inline Citations only when the ref exists in the message's
 * `source-document` parts (otherwise the literal `[S1]` text stays).
 */
export function linkifyCitations(text: string): string {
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

function labelText(children: ReactNode, fallback: string): string {
  if (typeof children === 'string') return children
  if (typeof children === 'number') return String(children)
  if (Array.isArray(children)) {
    const joined = children
      .map((child) => (typeof child === 'string' || typeof child === 'number' ? String(child) : ''))
      .join('')
    return joined || fallback
  }
  return fallback
}

// Streamdown primitives mapped to rough copy classes (src/styles/markdown.css).
// Only presentation changes here: parsing, plugins and citation linkifying stay
// untouched, and every override keeps streaming-safe element structure.
function headingClassName(
  level: 1 | 2 | 3 | 4 | 5 | 6,
  className?: string,
): string {
  return cn('md-heading', `md-h${level}`, level <= 3 && 'md-step', className)
}

function MarkdownH1({ className, ...props }: React.ComponentProps<'h1'> & ExtraProps) {
  return <h1 className={headingClassName(1, className)} {...splitNode(props)} />
}

function MarkdownH2({ className, ...props }: React.ComponentProps<'h2'> & ExtraProps) {
  return <h2 className={headingClassName(2, className)} {...splitNode(props)} />
}

function MarkdownH3({ className, ...props }: React.ComponentProps<'h3'> & ExtraProps) {
  return <h3 className={headingClassName(3, className)} {...splitNode(props)} />
}

function MarkdownH4({ className, ...props }: React.ComponentProps<'h4'> & ExtraProps) {
  return <h4 className={headingClassName(4, className)} {...splitNode(props)} />
}

function MarkdownH5({ className, ...props }: React.ComponentProps<'h5'> & ExtraProps) {
  return <h5 className={headingClassName(5, className)} {...splitNode(props)} />
}

function MarkdownH6({ className, ...props }: React.ComponentProps<'h6'> & ExtraProps) {
  return <h6 className={headingClassName(6, className)} {...splitNode(props)} />
}

function MarkdownUl({ className, ...props }: React.ComponentProps<'ul'> & ExtraProps) {
  return <ul className={cn('md-ul', className)} {...splitNode(props)} />
}

// role="list" keeps list semantics when Safari sees list-style: none.
function MarkdownOl({ className, ...props }: React.ComponentProps<'ol'> & ExtraProps) {
  return (
    <ol role="list" className={cn('md-ol', className)} {...splitNode(props)} />
  )
}

// Wrap Streamdown's default li so single-paragraph items still unwrap, and
// swap its py-1 for the list rhythm in markdown.css.
function MarkdownLi({ className, ...props }: React.ComponentProps<'li'> & ExtraProps) {
  return <DefaultLi {...props} className={cn('md-li py-0', className)} />
}

function MarkdownBlockquote({
  className,
  ...props
}: React.ComponentProps<'blockquote'> & ExtraProps) {
  return <blockquote className={cn('md-blockquote', className)} {...splitNode(props)} />
}

function MarkdownHr({ className, ...props }: React.ComponentProps<'hr'> & ExtraProps) {
  return <hr className={cn('md-hr', className)} {...splitNode(props)} />
}

function MarkdownTable({ className, ...props }: React.ComponentProps<'table'> & ExtraProps) {
  return (
    <div
      data-slot="markdown-table"
      role="region"
      aria-label={copy.markdown.tableScroll}
      tabIndex={0}
      className="md-table-wrap not-typeset scroll-fade-x max-w-full overflow-x-auto overscroll-x-contain"
    >
      <table className={cn('md-table', className)} {...splitNode(props)} />
    </div>
  )
}

function MarkdownThead({ className, ...props }: React.ComponentProps<'thead'> & ExtraProps) {
  return <thead className={cn('md-thead', className)} {...splitNode(props)} />
}

function MarkdownTbody({ className, ...props }: React.ComponentProps<'tbody'> & ExtraProps) {
  return <tbody className={cn('md-tbody', className)} {...splitNode(props)} />
}

function MarkdownTr({ className, ...props }: React.ComponentProps<'tr'> & ExtraProps) {
  return <tr className={cn('md-tr', className)} {...splitNode(props)} />
}

function MarkdownTh({ className, ...props }: React.ComponentProps<'th'> & ExtraProps) {
  return <th className={cn('md-th', className)} {...splitNode(props)} />
}

function MarkdownTd({ className, ...props }: React.ComponentProps<'td'> & ExtraProps) {
  return <td className={cn('md-td', className)} {...splitNode(props)} />
}

// Wrap Streamdown's default image so the streaming placeholder and wrapper
// stay intact; markdown.css caps size, rounds and borders the figure. Model
// markdown may only use https(s), root-relative paths or raster data URLs.
function MarkdownImage({ className, src, ...props }: React.ComponentProps<'img'> & ExtraProps) {
  const safeSrc = safeMarkdownImageSrc(typeof src === 'string' ? src : undefined)
  if (!safeSrc) return null
  return (
    <DefaultImage
      {...props}
      src={safeSrc}
      referrerPolicy="no-referrer"
      className={cn('h-auto max-w-full rounded-lg', className)}
    />
  )
}

function MarkdownDetails({
  className,
  ...props
}: React.ComponentProps<'details'> & ExtraProps) {
  return <details className={cn('md-details', className)} {...splitNode(props)} />
}

function MarkdownSummary({
  className,
  ...props
}: React.ComponentProps<'summary'> & ExtraProps) {
  return <summary className={cn('md-summary', className)} {...splitNode(props)} />
}

/** Highlighter tint per message accent; hl-1..3 all pass AA with `text-hl-ink`. */
const CITATION_ACCENT: Record<MarkdownAccent, string> = {
  0: 'bg-hl-1 text-hl-ink hover:bg-hl-1 hover:text-hl-ink dark:hover:bg-hl-1',
  1: 'bg-hl-2 text-hl-ink hover:bg-hl-2 hover:text-hl-ink dark:hover:bg-hl-2',
  2: 'bg-hl-3 text-hl-ink hover:bg-hl-3 hover:text-hl-ink dark:hover:bg-hl-3',
}

/**
 * AI Elements Inline Citation (docs/ai-elements.md §4.6, vendored
 * ai-elements/inline-citation.md): HoverCard on a `Button size="xs"` skinned
 * as a tactile highlighter-tinted [S1] chip (2 px ink border, `shadow-ink`,
 * presses 1 px on fine pointers and active, 44 px hit area on touch). Hover and
 * keyboard focus open it on desktop; on touch a tap toggles it (pointerType
 * `touch`), and Base UI's PreviewCard dismisses on Escape. The card is
 * scannable: source title, page/section pill and snippet.
 */
function CitationChip({ source, label }: { source: SourceDocumentPart; label: string }) {
  const [open, setOpen] = useState(false)
  const accent = useContext(MarkdownAccentContext)
  const meta = readSourceMeta(source)
  const title = meta.locator ? `${meta.docName} · ${meta.locator}` : meta.docName

  return (
    <HoverCard open={open} onOpenChange={setOpen}>
      <HoverCardTrigger
        delay={10}
        closeDelay={100}
        render={
          <Button
            type="button"
            variant="ghost"
            size="xs"
            data-citation-ref={meta.ref}
            data-motion-still="true"
            aria-label={copy.markdown.citationAria
              .replace('{ref}', meta.ref)
              .replace('{title}', title)}
            className={cn(
              `relative mx-0.5 inline-flex h-6 min-w-7 items-center justify-center gap-0.5 rounded-md border-2 border-foreground/80 px-1.5 align-baseline font-mono text-[0.68rem] leading-none font-bold text-hl-ink shadow-ink transition-[color,background-color,border-color,box-shadow,translate,transform] duration-150 ease-out hover:border-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring data-popup-open:border-foreground data-popup-open:shadow-none active:shadow-none pointer-fine:hover:shadow-none motion-safe:active:translate-x-px motion-safe:active:translate-y-px motion-safe:pointer-fine:hover:translate-x-px motion-safe:pointer-fine:hover:translate-y-px motion-reduce:transition-none after:absolute after:-inset-2.5 after:content-[''] sm:after:hidden`,
              CITATION_ACCENT[accent],
            )}
            onPointerDown={(event) => {
              if (event.pointerType === 'touch') setOpen((value) => !value)
            }}
          />
        }
      >
        [{label}]
      </HoverCardTrigger>
      <HoverCardContent
        data-citation-card={meta.ref}
        className="flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-2 border border-rule/70 p-3"
      >
        <SourceCardBody meta={meta} />
      </HoverCardContent>
    </HoverCard>
  )
}

function MarkdownLink({
  href,
  title,
  className,
  children,
}: React.ComponentProps<'a'> & ExtraProps) {
  const sources = useContext(MarkdownSourceContext)

  if (href?.startsWith('#cite-')) {
    const ref = href.slice('#cite-'.length)
    const label = labelText(children, ref)
    const source = sources.get(ref)
    // Match only valid refs present in this message's sources; unknown refs stay literal.
    if (!source) {
      return (
        <span data-citation-ref={ref} className="font-mono text-xs">
          [{label}]
        </span>
      )
    }
    return <CitationChip source={source} label={label} />
  }

  const safeHref = safeMarkdownHref(href)
  if (!safeHref) {
    return <span className={cn('md-link break-words [overflow-wrap:anywhere]', className)}>{children}</span>
  }
  const external = isExternalHref(safeHref)
  return (
    <a
      href={safeHref}
      title={title}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      className={cn('md-link break-words [overflow-wrap:anywhere]', className)}
    >
      {children}
      {external ? <span className="sr-only"> ({copy.markdown.newTab})</span> : null}
    </a>
  )
}

function MarkdownCodeBlock({ code, language }: { code: string; language: string }) {
  // True while the closing fence has not arrived yet.
  const incomplete = useIsCodeFenceIncomplete()
  const lines = useHighlightedCode(code, language)
  const isMobile = useIsMobile()
  const languageLabel = language.trim().toLowerCase() || copy.markdown.plainCode

  return (
    <CodeBlock className="not-typeset max-w-full border-rule/70 bg-background dark:bg-background">
      <CodeBlockHeader>
        <CodeBlockTitle className="font-hand text-xs font-bold tracking-wide text-muted-foreground">
          {languageLabel}
        </CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton
            value={code}
            disabled={incomplete}
            aria-label={incomplete ? copy.markdown.copyLocked : copy.markdown.copyCode}
          />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent wrap={isMobile}>
        {lines.map((line, index) => (
          <CodeBlockLine key={index}>{line}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  )
}

function MarkdownMermaid({ code }: { code: string }) {
  const incomplete = useIsCodeFenceIncomplete()
  const mermaidReady = useContext(MarkdownMermaidReadyContext)

  // While the fence is open (or the mermaid plugin chunk is still on its way)
  // show the Code Block; once both are ready let Streamdown render the diagram.
  if (incomplete || !mermaidReady) {
    return <MarkdownCodeBlock code={code} language="mermaid" />
  }

  return (
    <div className="not-typeset max-w-full overflow-x-auto overscroll-x-contain" data-slot="mermaid">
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
        className={cn(
          'box-decoration-clone rounded-md border border-rule/60 bg-muted px-1.5 py-0.5 font-mono text-[0.86em] font-medium text-foreground wrap-break-word [overflow-wrap:anywhere]',
          className,
        )}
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
  a: MarkdownLink,
  blockquote: MarkdownBlockquote,
  code: MarkdownCode,
  details: MarkdownDetails,
  h1: MarkdownH1,
  h2: MarkdownH2,
  h3: MarkdownH3,
  h4: MarkdownH4,
  h5: MarkdownH5,
  h6: MarkdownH6,
  hr: MarkdownHr,
  img: MarkdownImage,
  li: MarkdownLi,
  ol: MarkdownOl,
  strong: MarkdownStrong,
  summary: MarkdownSummary,
  table: MarkdownTable,
  tbody: MarkdownTbody,
  td: MarkdownTd,
  th: MarkdownTh,
  thead: MarkdownThead,
  tr: MarkdownTr,
  ul: MarkdownUl,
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

// Pin Mermaid's strict security level explicitly (no raw HTML/click handlers
// in generated diagrams) so future library defaults cannot weaken it silently.
const mermaidOptions: MermaidOptions = {
  config: { securityLevel: 'strict', startOnLoad: false },
  errorComponent: MermaidError,
}

export function Markdown({
  text,
  streaming = false,
  accent = 0,
  sources,
  className,
}: MarkdownProps) {
  const { plugins, mermaidReady } = useMarkdownPlugins(text)
  const sourceMap = useMemo(() => {
    const map = new Map<string, SourceDocumentPart>()
    for (const source of sources ?? []) {
      if (!map.has(source.sourceId)) map.set(source.sourceId, source)
    }
    return map
  }, [sources])

  return (
    <MarkdownAccentContext.Provider value={accent}>
      <MarkdownSourceContext.Provider value={sourceMap}>
        <MarkdownMermaidReadyContext.Provider value={mermaidReady}>
          <div
            data-slot="markdown"
            data-accent={accent}
            className={cn('typeset typeset-nini min-w-0 max-w-full', className)}
          >
            <Streamdown
              className="min-w-0"
              plugins={plugins}
              components={markdownComponents}
              parseIncompleteMarkdown
              isAnimating={streaming}
              controls={false}
              tableMaxHeight={0}
              translations={translations}
              mermaid={mermaidOptions}
            >
              {linkifyCitations(text)}
            </Streamdown>
          </div>
        </MarkdownMermaidReadyContext.Provider>
      </MarkdownSourceContext.Provider>
    </MarkdownAccentContext.Provider>
  )
}
