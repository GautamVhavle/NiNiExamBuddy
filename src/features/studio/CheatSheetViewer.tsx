// Full-screen viewer for a compact chit-style cheat sheet. Renders dense notes,
// formulas, mnemonics, examples, traps and quick recall responsively.
import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { CopyIcon, NotebookPenIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { copy } from '@/copy'
import type { CheatSheetRecord } from '@/lib/db'
import { getCheatSheet, saveCheatSheet, updateCheatSheet } from '@/lib/repos/studio'
import { ArtifactSurface } from './ArtifactSurface'
import type { ArtifactHealthyState } from './ArtifactSurface'
import { StudioViewerActions } from './StudioViewerActions'
import { useFullscreen } from './use-fullscreen'

const SECTION_ACCENTS = ['bg-hl-1', 'bg-hl-2', 'bg-hl-3', 'bg-sticky', 'bg-hl-2', 'bg-hl-1']

export function cheatSheetToText(sheet: CheatSheetRecord): string {
  const data = sheet.data
  if (!data) {
    return [sheet.title, sheet.topic, sheet.meta?.description ?? ''].filter(Boolean).join('\n')
  }
  const lines: string[] = [data.title, data.topic, '', data.hook]
  if (data.metaphor) lines.push(`Yaad rakhne ka naksha: ${data.metaphor}`)
  lines.push('')
  for (const section of data.sections) {
    lines.push(`[${section.heading}${section.badge ? ` · ${section.badge}` : ''}]`)
    for (const point of section.points) lines.push(`- ${point}`)
    lines.push('')
  }
  if (data.formulas.length > 0) {
    lines.push('Formulas:')
    for (const formula of data.formulas) {
      lines.push(`- ${formula.name}: ${formula.formula}${formula.note ? ` (${formula.note})` : ''}`)
    }
    lines.push('')
  }
  if (data.mnemonics.length > 0) {
    lines.push('Yaad rakhne ka jugaad:')
    for (const item of data.mnemonics) lines.push(`- ${item}`)
    lines.push('')
  }
  for (const example of data.examples) {
    lines.push(`Example: ${example.prompt}`)
    example.steps.forEach((step, index) => lines.push(`${index + 1}. ${step}`))
    lines.push(`Answer: ${example.answer}`, '')
  }
  lines.push('Traps:')
  for (const trap of data.traps) lines.push(`- ${trap}`)
  lines.push('', 'Quick recall:')
  for (const item of data.quickRecall) lines.push(`- ${item}`)
  return lines.join('\n')
}

function SectionChit({
  heading,
  badge,
  points,
  accent,
}: {
  heading: string
  badge?: string
  points: string[]
  accent: string
}) {
  return (
    <section className="flex min-w-0 break-inside-avoid flex-col overflow-hidden rounded-lg border-2 border-foreground/80 bg-card shadow-ink">
      <div aria-hidden="true" className={cn('h-1.5 w-full', accent)} />
      <div className="flex min-w-0 flex-col gap-1.5 px-2.5 py-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <h3 className="min-w-0 font-hand text-sm leading-tight font-bold text-foreground wrap-break-word">
            <span className="box-decoration-clone bg-hl-1/70 px-0.5 text-hl-ink">
              {heading}
            </span>
          </h3>
          {badge ? (
            <span className="shrink-0 rounded-full border border-foreground/40 bg-background px-1.5 py-0.5 font-mono text-[0.62rem] font-bold text-muted-foreground">
              {badge}
            </span>
          ) : null}
        </div>
        <ul className="flex min-w-0 flex-col gap-1">
          {points.map((point, index) => (
            <li
              key={`${index}-${point.slice(0, 18)}`}
              className="flex min-w-0 items-start gap-1.5 text-xs leading-snug text-foreground sm:text-[0.8rem]"
            >
              <span aria-hidden="true" className="mt-1 size-1.5 shrink-0 rounded-full bg-margin" />
              <span className="min-w-0 flex-1 wrap-break-word">{point}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function CheatSheetSheet({
  sheet,
  className,
}: {
  sheet: CheatSheetRecord
  className?: string
}) {
  const data = sheet.data
  const t = copy.studio.cheatSheetViewer
  if (!data) return null
  return (
    <article
      data-slot="cheat-sheet-sheet"
      aria-label={t.sheetAria.replace('{name}', data.title)}
      className={cn(
        'relative mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/80 bg-paper p-3 text-foreground shadow-ink sm:p-5',
        className,
      )}
    >
      <header className="flex min-w-0 flex-col gap-2 border-b-2 border-dashed border-rule/80 pb-3">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="font-hand text-xs font-bold tracking-wide text-margin uppercase">
              Cheat sheet · {data.topic}
            </p>
            <h2 className="min-w-0 font-display text-xl leading-tight text-foreground wrap-break-word sm:text-2xl">
              {data.title}
            </h2>
          </div>
          <Badge variant="hand" className="shrink-0 font-hand">
            Chit notes
          </Badge>
        </div>
        <p className="min-w-0 rounded-md border-l-4 border-margin bg-hl-1/40 px-2.5 py-1.5 text-sm leading-snug font-medium text-foreground wrap-break-word">
          {data.hook}
        </p>
        {data.metaphor ? (
          <div className="flex min-w-0 items-start gap-2 rounded-md border border-foreground/60 bg-sticky px-2.5 py-1.5 text-sticky-foreground rotate-[-0.2deg]">
            <span aria-hidden="true" className="text-sm leading-none">📌</span>
            <p className="min-w-0 flex-1 text-xs leading-snug wrap-break-word">
              <span className="font-bold">{t.metaphorLabel}: </span>
              {data.metaphor}
            </p>
          </div>
        ) : null}
      </header>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        {data.sections.map((section, index) => (
          <SectionChit
            key={`${index}-${section.heading}`}
            heading={section.heading}
            badge={section.badge}
            points={section.points}
            accent={SECTION_ACCENTS[index % SECTION_ACCENTS.length] ?? 'bg-hl-1'}
          />
        ))}
      </div>

      {data.formulas.length > 0 || data.mnemonics.length > 0 ? (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {data.formulas.length > 0 ? (
            <section className="flex min-w-0 flex-col gap-2 rounded-lg border-2 border-foreground/80 bg-card p-2.5 shadow-ink">
              <h3 className="font-hand text-sm font-bold text-foreground">
                <span className="box-decoration-clone bg-hl-2/70 px-0.5 text-hl-ink">
                  {t.formulasLabel}
                </span>
              </h3>
              <ul className="flex min-w-0 flex-col gap-1.5">
                {data.formulas.map((formula, index) => (
                  <li
                    key={`${index}-${formula.name}`}
                    className="flex min-w-0 flex-col gap-0.5 rounded-md border border-border bg-background/70 px-2 py-1.5"
                  >
                    <span className="min-w-0 font-hand text-xs font-bold text-margin wrap-break-word">
                      {formula.name}
                    </span>
                    <code className="min-w-0 overflow-x-auto font-mono text-xs font-bold text-foreground">
                      {formula.formula}
                    </code>
                    {formula.note ? (
                      <span className="min-w-0 text-[0.7rem] leading-snug text-muted-foreground wrap-break-word">
                        {formula.note}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {data.mnemonics.length > 0 ? (
            <section className="flex min-w-0 flex-col gap-2">
              <div className="flex min-w-0 flex-col gap-2 rounded-lg border-2 border-foreground/80 bg-sticky p-2.5 text-sticky-foreground shadow-ink rotate-[0.3deg]">
                <h3 className="font-hand text-sm font-bold">🧠 {t.mnemonicLabel}</h3>
                <ul className="flex min-w-0 flex-col gap-1.5">
                  {data.mnemonics.map((item, index) => (
                    <li
                      key={`${index}-${item.slice(0, 16)}`}
                      className="min-w-0 text-xs leading-snug font-medium wrap-break-word sm:text-[0.8rem]"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              {data.traps.length > 0 ? (
                <div className="flex min-w-0 flex-col gap-1.5 rounded-lg border-2 border-margin/70 bg-destructive/10 p-2.5">
                  <h3 className="font-hand text-sm font-bold text-margin">⚠️ {t.trapsLabel}</h3>
                  <ul className="flex min-w-0 flex-col gap-1">
                    {data.traps.map((trap, index) => (
                      <li
                        key={`${index}-${trap.slice(0, 16)}`}
                        className="flex min-w-0 items-start gap-1.5 text-xs leading-snug wrap-break-word"
                      >
                        <span aria-hidden="true" className="mt-0.5 shrink-0 font-bold text-margin">
                          ✗
                        </span>
                        <span className="min-w-0 flex-1">{trap}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      ) : null}

      {data.examples.length > 0 ? (
        <section className="flex min-w-0 flex-col gap-2 rounded-lg border-2 border-foreground/80 bg-card p-2.5 shadow-ink">
          <h3 className="font-hand text-sm font-bold text-foreground">
            <span className="box-decoration-clone bg-hl-3/70 px-0.5 text-hl-ink">
              {t.examplesLabel}
            </span>
          </h3>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            {data.examples.map((example, index) => (
              <div
                key={`${index}-${example.prompt.slice(0, 16)}`}
                className="flex min-w-0 flex-col gap-1.5 rounded-md border border-dashed border-rule/80 bg-background/60 p-2"
              >
                <p className="min-w-0 text-xs leading-snug font-semibold wrap-break-word">
                  {example.prompt}
                </p>
                <ol className="flex min-w-0 flex-col gap-1">
                  {example.steps.map((step, stepIndex) => (
                    <li
                      key={`${stepIndex}-${step.slice(0, 16)}`}
                      className="flex min-w-0 items-start gap-1.5 text-xs leading-snug wrap-break-word"
                    >
                      <span
                        aria-hidden="true"
                        className="flex size-4 shrink-0 items-center justify-center rounded-full bg-foreground font-mono text-[0.6rem] font-bold text-background"
                      >
                        {stepIndex + 1}
                      </span>
                      <span className="min-w-0 flex-1">{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="min-w-0 rounded-md bg-hl-2/40 px-2 py-1 text-xs leading-snug font-bold wrap-break-word">
                  {t.answerLabel}: {example.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {data.traps.length > 0 && data.mnemonics.length === 0 ? (
        <section className="flex min-w-0 flex-col gap-1.5 rounded-lg border-2 border-margin/70 bg-destructive/10 p-2.5">
          <h3 className="font-hand text-sm font-bold text-margin">⚠️ {t.trapsLabel}</h3>
          <ul className="flex min-w-0 flex-col gap-1">
            {data.traps.map((trap, index) => (
              <li
                key={`${index}-${trap.slice(0, 16)}`}
                className="min-w-0 text-xs leading-snug wrap-break-word"
              >
                {trap}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.quickRecall.length > 0 ? (
        <section className="flex min-w-0 flex-col gap-2 rounded-lg border-2 border-dashed border-foreground/70 bg-background/60 p-2.5">
          <h3 className="font-hand text-sm font-bold text-foreground">⚡ {t.recallLabel}</h3>
          <ul className="grid min-w-0 gap-1.5 sm:grid-cols-2">
            {data.quickRecall.map((item, index) => (
              <li
                key={`${index}-${item.slice(0, 16)}`}
                className="flex min-w-0 items-start gap-2 rounded-md bg-card px-2 py-1.5 text-xs leading-snug wrap-break-word"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border-2 border-foreground/70 bg-background"
                />
                <span className="min-w-0 flex-1">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  )
}

export type CheatSheetViewerProps = {
  sheet: CheatSheetRecord | null
  onOpenChange: (open: boolean) => void
  onUpdated?: (record: CheatSheetRecord) => void
}

export function CheatSheetViewer({ sheet, onOpenChange, onUpdated }: CheatSheetViewerProps) {
  const [copied, setCopied] = useState(false)
  const fullscreen = useFullscreen()
  const t = copy.studio.cheatSheetViewer

  const handleArtifactHealthy = useCallback(
    async ({ html, meta }: ArtifactHealthyState) => {
      if (!sheet) return
      try {
        const existing = await getCheatSheet(sheet.id)
        if (!existing) {
          const saved = await saveCheatSheet({ ...sheet, html, ...(meta ? { meta } : {}) })
          if (saved) toast.success(copy.studio.create.savedCheatSheet)
          return
        }
        if (existing.html === html) return
        const updated: CheatSheetRecord = {
          ...sheet,
          html,
          ...(meta ? { meta } : {}),
          updatedAt: Date.now(),
        }
        const { id: _id, ...patch } = updated
        const saved = await updateCheatSheet(sheet.id, patch)
        if (!saved) return
        toast.success(copy.studio.repair.fixed)
        onUpdated?.(updated)
      } catch {
        toast.error(copy.studio.create.failed)
      }
    },
    [sheet, onUpdated],
  )

  if (!sheet) return null
  const legacy = !sheet.html && Boolean(sheet.data)

  const handleCopy = () => {
    void (async () => {
      try {
        if (typeof navigator === 'undefined' || !navigator.clipboard) throw new Error('no clipboard')
        await navigator.clipboard.writeText(cheatSheetToText(sheet))
        setCopied(true)
        toast.success(t.copied)
        window.setTimeout(() => setCopied(false), 1600)
      } catch {
        toast.error(t.copyFailed)
      }
    })()
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-slot="cheat-sheet-viewer"
        data-pseudo-fullscreen={fullscreen.pseudo ? '' : undefined}
        className="fixed top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 data-[pseudo-fullscreen]:z-[999] sm:max-w-none"
      >
        <DialogDescription className="sr-only">
          {sheet.data?.hook ?? sheet.meta?.description ?? sheet.title}
        </DialogDescription>
        <header className="flex shrink-0 items-center gap-2 border-b-2 border-foreground/80 bg-paper px-2 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 sm:px-4">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={t.closeAria}
            onClick={() => onOpenChange(false)}
          >
            <XIcon aria-hidden="true" />
          </Button>
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-sticky text-foreground shadow-ink"
          >
            <NotebookPenIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <DialogTitle className="min-w-0 truncate font-display text-base leading-tight text-foreground sm:text-lg">
              {sheet.title}
            </DialogTitle>
            <p className="min-w-0 truncate font-hand text-[0.68rem] leading-tight text-muted-foreground sm:text-xs">
              {sheet.topic && sheet.topic !== sheet.title
                ? sheet.topic
                : (sheet.meta?.artStyle ?? sheet.topic)}
            </p>
          </div>
          {legacy ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 shrink-0 gap-1.5 px-2.5 text-xs sm:text-sm"
              aria-label={t.copy}
              onClick={handleCopy}
            >
              <CopyIcon data-icon="inline-start" aria-hidden="true" />
              <span className="hidden sm:inline">{copied ? copy.common.saved : t.copy}</span>
            </Button>
          ) : null}
          <StudioViewerActions
            kind="cheatsheet"
            recordId={sheet.id}
            recordTitle={sheet.title}
            fullscreen={fullscreen}
            canOpenInNewTab={Boolean(sheet.html)}
          />
        </header>
        {sheet.html ? (
          <ArtifactSurface
            key={sheet.id}
            target={{
              kind: 'cheatsheet',
              title: sheet.title,
              topic: sheet.topic,
              prompt: sheet.prompt,
              personaId: sheet.personaId,
              model: sheet.model,
              device: sheet.device,
              sourceThreadId: sheet.sourceThreadId ?? null,
              meta: sheet.meta,
            }}
            html={sheet.html}
            className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background"
            onHealthy={handleArtifactHealthy}
          />
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background px-2 py-3 sm:px-5 sm:py-5">
            <CheatSheetSheet sheet={sheet} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default CheatSheetViewer
