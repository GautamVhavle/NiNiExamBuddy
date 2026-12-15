import type * as React from 'react'
import { cn } from 'cn'

export type PageSectionProps = {
  eyebrow?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  className?: string
}

/** Section heading (Kalam eyebrow + Figtree title) + description + body. */
export function PageSection({ eyebrow, title, description, children, className }: PageSectionProps) {
  // Several settings sections reuse the section label as both eyebrow and title;
  // showing the same words twice in a row reads like a glitch.
  const showEyebrow =
    eyebrow !== undefined &&
    eyebrow !== null &&
    eyebrow !== '' &&
    !(typeof eyebrow === 'string' && typeof title === 'string' && eyebrow === title)
  return (
    <section data-slot="page-section" className={cn('flex min-w-0 flex-col gap-3', className)}>
      <header className="flex min-w-0 flex-col gap-1">
        {showEyebrow ? (
          <p className="font-hand text-sm leading-tight font-bold text-muted-foreground">{eyebrow}</p>
        ) : null}
        <h2 className="min-w-0 font-sans text-lg font-semibold tracking-tight wrap-break-word text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="min-w-0 text-sm text-muted-foreground wrap-break-word">{description}</p>
        ) : null}
      </header>
      {children ? <div className="flex min-w-0 flex-col gap-3">{children}</div> : null}
    </section>
  )
}
