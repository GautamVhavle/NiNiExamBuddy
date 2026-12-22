// src/features/chat/SourcesLine.tsx, AI Elements Sources pattern over the
// message's `source-document` parts (docs/ai-elements.md §4.4, vendored
// docs/vendor/shadcn/ai-elements/sources.md):
//   "Tere notes se {n} jagah padha" inside a compact "Kitab ke page" tray
//   (`Trace` + `TraceCollapsible`): BookOpen tile + count line and source chips
//   (`FileTextIcon`, `[S1]`, doc name, page/section pill). Chips open on hover
//   or focus as a scannable HoverCard (title, page, snippet) and a click opens
//   the source preview Sheet (`onOpenSource` seam). On phones the tray starts
//   compact and the chip list expands inline with the same `TraceCollapsible`.
import { useState, useSyncExternalStore } from 'react'
import { BookOpenIcon, FileTextIcon } from 'lucide-react'
import type { NiniUIMessage } from '@shared/types'
import { Button } from '@/components/ui/button'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from '@/components/ui/trace'
import { copy, pickLine } from '@/copy'
import { cn } from 'cn'
import { useIsMobile } from '@/hooks/use-mobile'

export type SourceDocumentPart = Extract<
  NiniUIMessage['parts'][number],
  { type: 'source-document' }
>

export type SourceMeta = {
  ref: string
  docName: string
  title: string
  snippet: string
  locator?: string
}

/** Design-system phone breakpoint (< 640 px): the tray starts compact there. */
const PHONE_QUERY = '(max-width: 639px)'

function subscribePhone(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const media = window.matchMedia(PHONE_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function getPhoneSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(PHONE_QUERY).matches
}

/** Sync phone-breakpoint read (no first-mount flash, resize-safe). */
function useIsPhone(): boolean {
  return useSyncExternalStore(subscribePhone, getPhoneSnapshot, () => false)
}

function readString(record: Record<string, unknown> | undefined, key: string): string | undefined {
  const value = record?.[key]
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function locatorFromTitle(title: string): string | undefined {
  const index = title.lastIndexOf(' · ')
  if (index === -1) return undefined
  const locator = title.slice(index + 3).trim()
  return locator.length > 0 ? locator : undefined
}

function docNameFromTitle(title: string): string {
  const index = title.lastIndexOf(' · ')
  const name = index === -1 ? title : title.slice(0, index)
  return name.trim() || copy.trace.sourceFallback
}

/** Reads doc name, locator and snippet from a `source-document` part (with title fallbacks). */
export function readSourceMeta(part: SourceDocumentPart): SourceMeta {
  const metadata = part.providerMetadata as
    | Record<string, Record<string, unknown> | undefined>
    | undefined
  const nini = metadata?.nini
  const title = part.title?.trim() ?? ''
  const docName = part.filename?.trim() || docNameFromTitle(title)
  const locator = readString(nini, 'locator') ?? locatorFromTitle(title)
  const meta: SourceMeta = {
    ref: part.sourceId,
    docName,
    title: title || docName,
    snippet: readString(nini, 'snippet') ?? '',
  }
  if (locator) meta.locator = locator
  return meta
}

/** `source-document` parts deduped by `sourceId`, in message order (Sources pattern). */
export function collectSources(parts: NiniUIMessage['parts']): SourceDocumentPart[] {
  const seen = new Set<string>()
  const sources: SourceDocumentPart[] = []
  for (const part of parts) {
    if (part.type !== 'source-document') continue
    if (seen.has(part.sourceId)) continue
    seen.add(part.sourceId)
    sources.push(part)
  }
  return sources
}

/**
 * Scannable source card body shared by the sources tray chips and the `[S1]`
 * Inline Citation hover cards: ref + title, page/section pill, chunk snippet.
 */
export function SourceCardBody({ meta }: { meta: SourceMeta }) {
  const heading = meta.locator ? `${meta.docName} · ${meta.locator}` : meta.docName
  return (
    <>
      <div className="flex min-w-0 items-start gap-2">
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-[5px] border border-foreground/30 bg-hl-1 text-hl-ink"
        >
          <FileTextIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="shrink-0 font-mono text-[0.65rem] font-bold text-muted-foreground">
              [{meta.ref}]
            </span>
            <span
              className="min-w-0 font-sans text-sm leading-snug font-semibold text-foreground wrap-break-word [overflow-wrap:anywhere]"
              title={heading}
            >
              {meta.docName}
            </span>
          </div>
          {meta.locator ? (
            <span
              className="w-fit max-w-full rounded-sm border border-foreground/30 bg-hl-1 px-1.5 py-0.5 font-mono text-[0.65rem] leading-none font-bold text-hl-ink wrap-break-word [overflow-wrap:anywhere]"
              title={meta.locator}
            >
              {meta.locator}
            </span>
          ) : null}
        </div>
      </div>
      <p className="min-w-0 rounded-md border border-rule/70 bg-card px-2.5 py-2 font-sans text-xs leading-relaxed text-foreground wrap-break-word [overflow-wrap:anywhere]">
        {meta.snippet || copy.trace.sourceSnippetMissing}
      </p>
    </>
  )
}

function SourcePreviewSheet({
  source,
  onOpenChange,
}: {
  source: SourceDocumentPart | null
  onOpenChange: (open: boolean) => void
}) {
  const isMobile = useIsMobile()
  const meta = source ? readSourceMeta(source) : null

  return (
    <Sheet open={source !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        showCloseButton={false}
        className={
          isMobile
            ? 'max-h-[75dvh] pb-[max(env(safe-area-inset-bottom),1rem)]'
            : 'data-[side=right]:w-full data-[side=right]:sm:max-w-md'
        }
      >
        {meta ? (
          <>
            <SheetHeader className="min-w-0">
              <SheetTitle className="min-w-0 font-display text-base wrap-break-word [overflow-wrap:anywhere]">
                <span className="me-1.5 font-mono text-xs font-bold text-muted-foreground">
                  [{meta.ref}]
                </span>
                {meta.docName}
              </SheetTitle>
              <SheetDescription className="min-w-0 wrap-break-word">
                {meta.locator ? `${copy.trace.sourceSheetDescription} · ${meta.locator}` : copy.trace.sourceSheetDescription}
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">
              <p className="min-w-0 rounded-md border border-rule/70 bg-card px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap text-foreground wrap-break-word [overflow-wrap:anywhere]">
                {meta.snippet || copy.trace.sourceSnippetMissing}
              </p>
            </div>
            <div className="flex shrink-0 justify-end px-4 pb-4">
              <SheetClose
                render={<Button type="button" variant="outline" className="min-h-11 px-4" />}
              >
                {copy.common.close}
              </SheetClose>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

export type SourcesLineProps = {
  sources: readonly SourceDocumentPart[]
  /** Stable key for the rotating copy line ("Tere notes se {n} jagah padha"). */
  messageId: string
  /** Seam: parent handles the source click (defaults to the built-in preview sheet). */
  onOpenSource?: (part: SourceDocumentPart) => void
  /** Preview override for /dev/kitchen-sink: start open or compact on any viewport. */
  defaultOpen?: boolean
  className?: string
}

/**
 * AI Elements Sources pattern: `Trace` + `TraceCollapsible` (vendored
 * sources.md) skinned as the compact "Kitab ke page" tray. Tablets/desktop
 * show the page chips straight away; phones start compact and expand inline.
 */
export function SourcesLine({
  sources,
  messageId,
  onOpenSource,
  defaultOpen,
  className,
}: SourcesLineProps) {
  const [preview, setPreview] = useState<SourceDocumentPart | null>(null)
  const [expanded, setExpanded] = useState<boolean | undefined>(defaultOpen)
  const isPhone = useIsPhone()
  if (sources.length === 0) return null

  const open = expanded ?? !isPhone
  const countLine = pickLine(copy.trace.sources, `${messageId}:sources`, {
    n: String(sources.length),
  })

  const openSource = (part: SourceDocumentPart) => {
    if (onOpenSource) onOpenSource(part)
    else setPreview(part)
  }

  return (
    <>
      <div
        data-slot="sources-tray"
        data-open={open ? 'true' : 'false'}
        className={cn('min-w-0 rounded-md border border-rule/70 bg-card/70', className)}
      >
        <Trace className="gap-0.5">
          <TraceCollapsible open={open} onOpenChange={(next) => setExpanded(next)}>
            <TraceCollapsibleTrigger className="w-full max-w-full gap-2 rounded-md px-2 py-1.5 text-left text-foreground hover:bg-muted/40 hover:text-foreground">
              <TraceLine
                data-work-trace-sources="true"
                className="min-w-0 flex-1 items-center gap-2 text-foreground in-[button:hover]:text-foreground"
              >
                <span
                  aria-hidden="true"
                  className="flex size-7 shrink-0 items-center justify-center rounded-[5px] border border-foreground/30 bg-hl-1 text-hl-ink"
                >
                  <BookOpenIcon className="size-4" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-hand text-xs leading-tight font-bold text-foreground">
                    {copy.chat.sources.label}
                  </span>
                  <TraceTitle
                    className="min-w-0 font-sans text-xs leading-snug text-muted-foreground"
                    title={countLine}
                  >
                    {countLine}
                  </TraceTitle>
                </span>
              </TraceLine>
            </TraceCollapsibleTrigger>
            <TraceCollapsibleContent className="mt-0 mb-0 ml-0 border-l-0 pr-0 pl-0">
              <Trace className="gap-1.5 px-2 pb-2">
                <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:flex-wrap">
                  {sources.map((source) => {
                    const meta = readSourceMeta(source)
                    const heading = meta.locator
                      ? `${meta.docName} · ${meta.locator}`
                      : meta.docName
                    return (
                      <HoverCard key={source.sourceId}>
                        <HoverCardTrigger
                          delay={10}
                          closeDelay={100}
                          render={
                            <button
                              type="button"
                              data-source-ref={meta.ref}
                              data-motion-still="true"
                              aria-label={copy.chat.sources.chipAria
                                .replace('{ref}', meta.ref)
                                .replace('{title}', heading)}
                              aria-haspopup="dialog"
                              className="flex min-h-11 w-full max-w-full min-w-0 items-center rounded-md border border-rule/80 bg-paper px-2 py-1.5 text-left text-foreground outline-none transition-[background-color,border-color,translate] duration-150 ease-out pointer-fine:hover:border-foreground/50 pointer-fine:hover:bg-sticky focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring active:bg-sticky motion-safe:active:translate-y-px motion-safe:pointer-fine:hover:-translate-y-px motion-reduce:transition-none sm:min-h-9 sm:w-auto"
                              onClick={() => openSource(source)}
                            />
                          }
                        >
                          <TraceLine className="w-full min-w-0 gap-1.5 text-foreground in-[button:hover]:text-foreground sm:w-auto">
                            <TraceIcon className="text-muted-foreground">
                              <FileTextIcon />
                            </TraceIcon>
                            <span className="shrink-0 font-mono text-[0.65rem] leading-none font-bold text-muted-foreground">
                              [{meta.ref}]
                            </span>
                            <TraceTitle
                              className="min-w-0 flex-1 font-sans text-xs font-medium text-foreground sm:flex-none sm:max-w-48 lg:max-w-64"
                              title={heading}
                            >
                              {meta.docName}
                            </TraceTitle>
                            {meta.locator ? (
                              <span
                                className="max-w-28 shrink-0 truncate rounded-sm border border-foreground/30 bg-hl-1 px-1.5 py-0.5 font-mono text-[0.65rem] leading-none font-bold text-hl-ink"
                                title={meta.locator}
                              >
                                {meta.locator}
                              </span>
                            ) : null}
                          </TraceLine>
                        </HoverCardTrigger>
                        <HoverCardContent className="flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-2 border border-rule/70 p-3">
                          <SourceCardBody meta={meta} />
                        </HoverCardContent>
                      </HoverCard>
                    )
                  })}
                </div>
              </Trace>
            </TraceCollapsibleContent>
          </TraceCollapsible>
        </Trace>
      </div>
      <SourcePreviewSheet
        source={preview}
        onOpenChange={(openSheet) => {
          if (!openSheet) setPreview(null)
        }}
      />
    </>
  )
}
