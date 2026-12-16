// One-page landscape visual study poster. Content is rendered inside a 16:9
// container-query sheet so every element scales from a phone landscape to a
// desktop monitor. Nini mode is playful; professional mode is clean and formal.
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { copy } from '@/copy'
import type { VisualRecord } from '@/lib/db'

function formulaLine(name: string, formula: string, note: string): string {
  return `${name}: ${formula}${note ? ` (${note})` : ''}`
}

export function visualToText(visual: VisualRecord): string {
  const data = visual.data
  if (!data) {
    return [visual.title, visual.topic, visual.meta?.description ?? ''].filter(Boolean).join('\n')
  }
  const lines: string[] = [data.title, data.subtitle, data.topic, '', data.bigIdea, '']
  lines.push('Key points:')
  for (const section of data.sections) {
    lines.push(`[${section.heading}]`)
    for (const point of section.points) lines.push(`- ${point}`)
  }
  lines.push('', 'Flow:')
  data.flow.forEach((step, index) => lines.push(`${index + 1}. ${step.label}${step.detail ? `: ${step.detail}` : ''}`))
  if (data.formulas.length > 0) {
    lines.push('', 'Formulas:')
    for (const f of data.formulas) lines.push(`- ${formulaLine(f.name, f.formula, f.note)}`)
  }
  lines.push('', `Example: ${data.example.question}`)
  data.example.steps.forEach((step, index) => lines.push(`${index + 1}. ${step}`))
  lines.push(`Answer: ${data.example.answer}`, '', `Yaad rakh: ${data.memoryHook}`)
  lines.push('Traps:', ...data.traps.map((trap) => `- ${trap}`))
  lines.push('Quick recall:', ...data.quickRecall.map((item) => `- ${item}`))
  lines.push('', `Takeaway: ${data.takeaway}`)
  return lines.join('\n')
}

export type VisualSheetProps = {
  visual: VisualRecord
  className?: string
}

export function VisualSheet({ visual, className }: VisualSheetProps) {
  const data = visual.data
  const isNini = visual.mode === 'nini'
  const t = copy.studio.visualViewer
  if (!data) return null
  return (
    <article
      data-slot="visual-sheet"
      data-mode={visual.mode}
      aria-label={t.sheetAria.replace('{name}', data.title)}
      className={cn(
        'visual-sheet relative rounded-xl text-foreground',
        isNini
          ? 'border-2 border-foreground/85 bg-paper shadow-ink'
          : 'border border-border bg-background shadow-soft',
        className,
      )}
    >
      {isNini ? (
        <span
          aria-hidden="true"
          className="absolute top-0 left-[8%] h-[2.2cqw] w-[14cqw] max-h-5 rounded-b-md bg-hl-1/80"
        />
      ) : null}
      <header className="flex min-w-0 shrink-0 items-start gap-[1.1cqw]">
        <div className="flex min-w-0 flex-1 flex-col gap-[0.3cqw]">
          <div className="flex min-w-0 flex-wrap items-center gap-[0.7cqw]">
            <h2
              className={cn(
                'min-w-0 font-display leading-tight wrap-break-word visual-sheet-title',
                isNini ? 'text-foreground' : 'font-sans font-bold tracking-tight',
              )}
            >
              {data.title}
            </h2>
            <Badge
              variant={isNini ? 'hand' : 'secondary'}
              className="shrink-0 text-[clamp(7px,0.82cqw,11px)] px-[0.7cqw] py-[0.2cqw]"
            >
              {data.topic}
            </Badge>
            <Badge
              variant="outline"
              className="hidden shrink-0 font-hand text-[clamp(7px,0.82cqw,11px)] sm:inline-flex"
            >
              {isNini ? t.niniBadge : t.professionalBadge}
            </Badge>
          </div>
          <p className="min-w-0 font-hand leading-snug text-muted-foreground wrap-break-word visual-sheet-subtitle">
            {data.subtitle}
          </p>
        </div>
        <div
          className={cn(
            'flex min-w-0 max-w-[36%] shrink-0 flex-col gap-[0.2cqw] rounded-lg px-[0.9cqw] py-[0.5cqw]',
            isNini
              ? 'border-2 border-foreground/80 bg-sticky text-sticky-foreground rotate-[0.5deg]'
              : 'border border-border bg-card',
          )}
        >
          <span
            className={cn(
              'font-hand font-bold uppercase tracking-wide text-margin visual-sheet-small',
              !isNini && 'text-primary',
            )}
          >
            {t.memoryHookLabel}
          </span>
          <span className="min-w-0 font-semibold leading-snug wrap-break-word visual-sheet-small">
            {data.memoryHook}
          </span>
        </div>
      </header>

      <div
        className={cn(
          'flex min-w-0 shrink-0 items-start gap-[0.55cqw] rounded-lg border px-[0.9cqw] py-[0.5cqw]',
          isNini
            ? 'border-foreground/70 bg-hl-1/40'
            : 'border-primary/30 bg-primary/5',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'shrink-0 font-display text-[1.2cqw] leading-none',
            isNini ? 'text-margin' : 'text-primary',
          )}
        >
          ★
        </span>
        <p className="min-w-0 flex-1 leading-snug font-medium wrap-break-word visual-sheet-bigidea">
          <span className="font-bold">{t.bigIdeaLabel}: </span>
          {data.bigIdea}
        </p>
      </div>

      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-[1.25fr_1fr] gap-[0.7cqw]">
        <section className="flex min-h-0 min-w-0 flex-col gap-[0.55cqw]">
          <div className="grid min-h-0 min-w-0 grid-cols-2 gap-[0.55cqw]">
            {data.sections.map((section, index) => (
              <div
                key={`${index}-${section.heading}`}
                className={cn(
                  'flex min-h-0 min-w-0 flex-col gap-[0.25cqw] overflow-hidden rounded-lg px-[0.7cqw] py-[0.5cqw]',
                  isNini
                    ? 'border-2 border-foreground/75 bg-card'
                    : 'border border-border bg-card',
                )}
              >
                <h3
                  className={cn(
                    'min-w-0 font-bold leading-tight wrap-break-word visual-sheet-heading',
                    isNini ? 'font-hand' : 'font-sans uppercase tracking-wide text-primary',
                  )}
                >
                  <span
                    className={cn(
                      isNini &&
                        'box-decoration-clone bg-hl-2/70 px-[0.2cqw] text-hl-ink',
                    )}
                  >
                    {section.heading}
                  </span>
                </h3>
                <ul className="flex min-h-0 min-w-0 flex-col gap-[0.12cqw]">
                  {section.points.map((point, pointIndex) => (
                    <li
                      key={`${pointIndex}-${point.slice(0, 12)}`}
                      className="flex min-w-0 items-start gap-[0.35cqw] leading-snug wrap-break-word visual-sheet-body"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-[0.35cqw] size-[0.4cqw] shrink-0 rounded-full',
                          isNini ? 'bg-margin' : 'bg-primary',
                        )}
                      />
                      <span className="min-w-0 flex-1">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {data.traps.length > 0 ? (
            <div
              className={cn(
                'flex min-w-0 shrink-0 items-start gap-[0.55cqw] rounded-lg px-[0.75cqw] py-[0.45cqw]',
                isNini
                  ? 'border-2 border-margin/60 bg-destructive/10'
                  : 'border border-destructive/40 bg-destructive/5',
              )}
            >
              <span
                className={cn(
                  'shrink-0 font-bold uppercase tracking-wide wrap-break-word visual-sheet-small',
                  isNini ? 'font-hand text-margin' : 'font-sans text-destructive',
                )}
              >
                ⚠ {t.trapsLabel}:
              </span>
              <p className="min-w-0 flex-1 leading-snug wrap-break-word visual-sheet-small">
                {data.traps.join(' · ')}
              </p>
            </div>
          ) : null}
        </section>

        <aside className="flex min-h-0 min-w-0 flex-col gap-[0.55cqw]">
          <section
            className={cn(
              'flex min-w-0 shrink-0 flex-col gap-[0.3cqw] rounded-lg px-[0.75cqw] py-[0.45cqw]',
              isNini ? 'border-2 border-foreground/75 bg-card' : 'border border-border bg-card',
            )}
          >
            <h3
              className={cn(
                'leading-tight visual-sheet-heading',
                isNini ? 'font-hand font-bold' : 'font-sans font-bold uppercase tracking-wide text-primary',
              )}
            >
              {t.flowLabel}
            </h3>
            <ol className="flex min-w-0 flex-col gap-[0.2cqw]">
              {data.flow.map((step, index) => (
                <li key={`${index}-${step.label}`} className="flex min-w-0 items-start gap-[0.4cqw]">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-[1.35cqw] min-h-[11px] min-w-[11px] shrink-0 items-center justify-center rounded-full font-mono text-[clamp(6px,0.8cqw,9px)] font-bold leading-none',
                      isNini
                        ? 'border border-foreground/70 bg-hl-1 text-hl-ink'
                        : 'bg-primary text-primary-foreground',
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug wrap-break-word visual-sheet-small">
                    <span className="font-bold">{step.label}</span>
                    {step.detail ? `: ${step.detail}` : ''}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {data.formulas.length > 0 ? (
            <section
              className={cn(
                'flex min-w-0 shrink-0 flex-col gap-[0.25cqw] rounded-lg px-[0.75cqw] py-[0.45cqw]',
                isNini ? 'border-2 border-foreground/75 bg-hl-3/35' : 'border border-border bg-muted/40',
              )}
            >
              <h3
                className={cn(
                  'leading-tight visual-sheet-heading',
                  isNini ? 'font-hand font-bold' : 'font-sans font-bold uppercase tracking-wide text-primary',
                )}
              >
                {t.formulasLabel}
              </h3>
              <ul className="flex min-w-0 flex-col gap-[0.15cqw]">
                {data.formulas.map((formula, index) => (
                  <li
                    key={`${index}-${formula.name}`}
                    className="min-w-0 leading-snug wrap-break-word visual-sheet-small"
                  >
                    <span className="font-hand font-bold">{formula.name}: </span>
                    <code className="font-mono font-semibold">{formula.formula}</code>
                    {formula.note ? (
                      <span className="text-muted-foreground"> ({formula.note})</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section
            className={cn(
              'flex min-w-0 flex-1 flex-col gap-[0.25cqw] overflow-hidden rounded-lg px-[0.75cqw] py-[0.45cqw]',
              isNini ? 'border-2 border-foreground/75 bg-card' : 'border border-border bg-card',
            )}
          >
            <h3
              className={cn(
                'leading-tight visual-sheet-heading',
                isNini ? 'font-hand font-bold' : 'font-sans font-bold uppercase tracking-wide text-primary',
              )}
            >
              {t.exampleLabel}
            </h3>
            <p className="min-w-0 font-semibold leading-snug wrap-break-word visual-sheet-small">
              {data.example.question}
            </p>
            <ol className="flex min-w-0 flex-col gap-[0.1cqw]">
              {data.example.steps.map((step, index) => (
                <li
                  key={`${index}-${step.slice(0, 12)}`}
                  className="min-w-0 leading-snug wrap-break-word visual-sheet-small"
                >
                  <span className="font-mono font-bold">{index + 1}.</span> {step}
                </li>
              ))}
            </ol>
            <p
              className={cn(
                'mt-auto min-w-0 rounded-md px-[0.45cqw] py-[0.2cqw] font-bold leading-snug wrap-break-word visual-sheet-small',
                isNini ? 'bg-hl-2/50 text-hl-ink' : 'bg-primary/10 text-primary',
              )}
            >
              {t.answerLabel}: {data.example.answer}
            </p>
          </section>
        </aside>
      </div>

      <footer className="flex min-w-0 shrink-0 flex-col gap-[0.3cqw]">
        <div className="grid min-w-0 grid-cols-[1.25fr_1fr] gap-[0.6cqw]">
          <div
            className={cn(
              'flex min-w-0 items-start gap-[0.4cqw] rounded-lg px-[0.65cqw] py-[0.4cqw]',
              isNini ? 'border border-dashed border-foreground/60 bg-background/60' : 'border border-border bg-muted/30',
            )}
          >
            <span
              className={cn(
                'shrink-0 font-bold visual-sheet-small',
                isNini ? 'font-hand' : 'font-sans uppercase tracking-wide text-primary',
              )}
            >
              ⚡ {t.recallLabel}:
            </span>
            <p className="min-w-0 flex-1 leading-snug wrap-break-word visual-sheet-small">
              {data.quickRecall.join('  ·  ')}
            </p>
          </div>
          <div
            className={cn(
              'flex min-w-0 items-center gap-[0.4cqw] rounded-lg px-[0.65cqw] py-[0.4cqw]',
              isNini ? 'bg-foreground text-background' : 'bg-primary text-primary-foreground',
            )}
          >
            <span className="shrink-0 font-bold uppercase tracking-wide visual-sheet-small">
              {t.takeawayLabel}:
            </span>
            <p className="min-w-0 flex-1 leading-snug wrap-break-word visual-sheet-small">
              {data.takeaway}
            </p>
          </div>
        </div>
      </footer>
    </article>
  )
}

export default VisualSheet
