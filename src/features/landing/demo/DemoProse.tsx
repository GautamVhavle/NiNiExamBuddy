// Lightweight markdown-flavoured renderer for dashboard demo replies. Keeps
// the landing bundle light (no Streamdown/Markdown chunk) while rendering real
// app-style highlights, formulas, bullet lists and check-question callouts.
import { Fragment } from 'react'

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <mark
          key={index}
          className="mx-0.5 rounded-[3px] bg-hl-1 px-1 font-bold text-hl-ink box-decoration-clone"
        >
          {part.slice(2, -2)}
        </mark>
      )
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={index}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.88em] font-semibold text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      )
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}

export function demoTextToPlain(text: string): string {
  return text
    .split('\n\n')
    .map((block) => {
      if (block.startsWith('[formula] ')) return block.slice('[formula] '.length)
      if (block.startsWith('> ')) return block.slice(2)
      return block
        .split('\n')
        .map((line) => (line.startsWith('- ') ? `• ${line.slice(2)}` : line))
        .join('\n')
    })
    .join('\n\n')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
}

export function DemoProse({ text, className }: { text: string; className?: string }) {
  const blocks = text.split('\n\n')

  return (
    <div
      data-slot="demo-prose"
      className={`ld-demo-prose min-w-0 text-[14px] text-foreground ${className ?? ''}`}
    >
      {blocks.map((block, blockIndex) => {
        if (block.startsWith('[formula] ')) {
          return (
            <p
              key={blockIndex}
              data-slot="demo-formula"
              className="my-2 inline-flex max-w-full flex-wrap items-center gap-2 rounded-md border-2 border-foreground/80 bg-hl-1 px-2.5 py-1 font-mono text-[12px] leading-snug font-bold text-hl-ink shadow-ink sm:text-[13px]"
            >
              <span className="font-hand text-[10px] leading-none font-bold tracking-wide uppercase opacity-75">
                Formula
              </span>
              <span className="min-w-0 wrap-break-word">{block.slice('[formula] '.length)}</span>
            </p>
          )
        }

        if (block.startsWith('> ')) {
          const content = block
            .slice(2)
            .split('\n')
            .map((line) => (line.startsWith('> ') ? line.slice(2) : line))
            .join(' ')
          return (
            <p
              key={blockIndex}
              data-slot="demo-callout"
              className="my-2 rounded-lg border border-dashed border-foreground/30 bg-card/70 px-3 py-2 text-[13px] leading-relaxed"
            >
              {renderInline(content)}
            </p>
          )
        }

        if (block.split('\n').every((line) => line.startsWith('- '))) {
          return (
            <ul key={blockIndex} className="my-2 flex list-none flex-col gap-0.5 pl-0">
              {block.split('\n').map((line, lineIndex) => (
                <li key={lineIndex} className="flex min-w-0 items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-[0.72em] size-1.5 shrink-0 rounded-full bg-primary"
                  />
                  <span className="min-w-0">{renderInline(line.slice(2))}</span>
                </li>
              ))}
            </ul>
          )
        }

        return (
          <p key={blockIndex} className="min-w-0 wrap-break-word">
            {renderInline(block)}
          </p>
        )
      })}
    </div>
  )
}
