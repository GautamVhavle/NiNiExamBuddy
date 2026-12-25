// Small shared landing pieces: GitHub star CTA and pixel doodle shapes that
// sit around sections without pulling new art or assets.
import { StarIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { GithubMark } from '@/components/brand/GithubMark'
import { GITHUB_REPO_URL } from '@/lib/links'

export function GithubStarLink({
  className,
  compact = false,
}: {
  className?: string
  compact?: boolean
}) {
  return (
    <a
      href={GITHUB_REPO_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={compact ? copy.landing.nav.starGithubAria : undefined}
      data-slot="landing-github-star"
      className={cn(
        'group inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border-2 border-ld-ink bg-white text-sm font-bold text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-ld-lemon active:translate-y-0 active:shadow-[1px_1px_0_var(--ld-ink)]',
        compact ? 'w-11 px-0' : 'px-3.5',
        className,
      )}
    >
      <GithubMark className="size-4" />
      {compact ? null : <span>{copy.landing.nav.starGithub}</span>}
      {compact ? null : (
        <StarIcon
          aria-hidden="true"
          className="size-3.5 fill-ld-lemon text-ld-ink transition-transform duration-200 group-hover:rotate-12 group-hover:fill-ld-ink"
        />
      )}
    </a>
  )
}

const SPARKLE_TONES = {
  lemon: 'var(--ld-lemon)',
  pink: 'var(--ld-pink)',
  sky: 'var(--ld-sky)',
  mint: 'var(--ld-mint)',
  ink: 'var(--ld-ink)',
  white: '#fff',
} as const

export function PixelSparkle({
  className,
  tone = 'lemon',
}: {
  className?: string
  tone?: keyof typeof SPARKLE_TONES
}) {
  const fill = SPARKLE_TONES[tone]
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      className={cn('pointer-events-none size-5', className)}
      focusable="false"
    >
      <rect x="9" y="1" width="6" height="6" fill={fill} />
      <rect x="1" y="9" width="6" height="6" fill={fill} />
      <rect x="17" y="9" width="6" height="6" fill={fill} />
      <rect x="9" y="17" width="6" height="6" fill={fill} />
      <rect x="7" y="7" width="10" height="10" fill={fill} />
    </svg>
  )
}

export function PixelFlower({
  className,
  tone = 'pink',
  center = 'lemon',
}: {
  className?: string
  tone?: keyof typeof SPARKLE_TONES
  center?: keyof typeof SPARKLE_TONES
}) {
  const petal = SPARKLE_TONES[tone]
  const core = SPARKLE_TONES[center]
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      className={cn('pointer-events-none size-7', className)}
      focusable="false"
    >
      <rect x="8" y="2" width="8" height="6" fill={petal} />
      <rect x="8" y="16" width="8" height="6" fill={petal} />
      <rect x="2" y="8" width="6" height="8" fill={petal} />
      <rect x="16" y="8" width="6" height="8" fill={petal} />
      <rect x="8" y="8" width="8" height="8" fill={core} />
    </svg>
  )
}

export function SquiggleDoodle({
  className,
  tone = 'var(--ld-pink)',
}: {
  className?: string
  tone?: string
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 12"
      fill="none"
      className={cn('pointer-events-none h-3 w-24', className)}
      focusable="false"
    >
      <path
        d="M3 8c10-8 20-8 30 0s20 8 30 0 20-8 30 0 20 8 24 4"
        stroke={tone}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  )
}
