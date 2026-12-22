import type * as React from 'react'
import { cn } from 'cn'

export type PageSectionProps = {
  eyebrow?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  className?: string
  /** Hide the Kalam eyebrow below `lg` when the phone page header already names the section. */
  hideEyebrowOnMobile?: boolean
  /** Hide the Figtree title below `lg` when it repeats the phone page header title. */
  hideTitleOnMobile?: boolean
}

/** Section heading (Kalam eyebrow + Figtree title) + description + body. */
export function PageSection({
  eyebrow,
  title,
  description,
  children,
  className,
  hideEyebrowOnMobile = false,
  hideTitleOnMobile = false,
}: PageSectionProps) {
  // Several settings sections reuse the section label as both eyebrow and title;
  // showing the same words twice in a row reads like a glitch.
  const showEyebrow =
    eyebrow !== undefined &&
    eyebrow !== null &&
    eyebrow !== '' &&
    !(typeof eyebrow === 'string' && typeof title === 'string' && eyebrow === title)
  return (
    <section data-slot="page-section" className={cn('flex min-w-0 flex-col gap-4', className)}>
      <header data-slot="page-section-header" className="flex min-w-0 flex-col gap-1.5">
        {showEyebrow ? (
          <p
            data-slot="page-section-eyebrow"
            className={cn(
              'font-hand text-sm leading-snug font-bold tracking-wide text-muted-foreground',
              hideEyebrowOnMobile && 'sr-only lg:not-sr-only',
            )}
          >
            {eyebrow}
          </p>
        ) : null}
        <h2
          data-slot="page-section-title"
          className={cn(
            'min-w-0 font-sans text-lg leading-snug font-semibold tracking-tight text-balance wrap-break-word text-foreground',
            hideTitleOnMobile && 'sr-only lg:not-sr-only',
          )}
        >
          {title}
        </h2>
        {description ? (
          <p
            data-slot="page-section-description"
            className="max-w-prose min-w-0 text-sm leading-relaxed text-pretty text-muted-foreground wrap-break-word"
          >
            {description}
          </p>
        ) : null}
      </header>
      {children ? (
        <div data-slot="page-section-body" className="flex min-w-0 flex-col gap-3">
          {children}
        </div>
      ) : null}
    </section>
  )
}
