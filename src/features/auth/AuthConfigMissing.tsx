import { Link } from 'react-router'
import { cn } from 'cn'
import { copy } from '@/copy'
import { Mascot } from '@/components/brand/Mascot'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
import { buttonVariants } from '@/components/ui/button'

/**
 * Shown instead of the auth tree when VITE_AUTH0_* build env is missing.
 * Mirrors the login screen's desk scene: wordmark header, theme doodles,
 * live sad NiNi peeking over a paper card and one way back to the landing.
 */
export function AuthConfigMissing() {
  return (
    <div
      data-slot="auth-config-missing"
      className="relative flex min-h-dvh w-full flex-col overflow-hidden bg-background text-foreground"
    >
      <ThemeDoodles scene="empty" className="absolute inset-0 opacity-50" />
      <header className="relative flex items-center justify-between px-4 py-4 sm:px-6">
        <Link
          to="/"
          aria-label={copy.common.logoLabel}
          className="inline-flex min-h-11 min-w-0 items-center gap-1 rounded-lg outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-ring"
        >
          <span className="font-display text-xl leading-none text-foreground">NiNi</span>
          <span className="font-sans text-base leading-none font-extrabold tracking-[-0.055em] text-foreground">
            ExamBuddy
          </span>
        </Link>
      </header>
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pt-2 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:px-6">
        <div className="relative flex w-full max-w-sm min-w-0 flex-col items-center self-center">
          <div className="relative z-10 flex justify-center">
            <Mascot
              size="xl"
              mood="sad"
              interactive
              className="size-24 border-2 border-foreground/80 shadow-ink sm:size-28"
            />
          </div>
          <section className="-mt-11 w-full min-w-0 rounded-[1.75rem] border-2 border-foreground/80 bg-paper px-5 pt-16 pb-6 text-center text-foreground shadow-ink sm:px-7">
            <h1 className="min-w-0 font-display text-xl leading-tight text-foreground wrap-break-word">
              {copy.auth.login.configTitle}
            </h1>
            <p className="mt-2 min-w-0 font-hand text-sm leading-snug text-muted-foreground [overflow-wrap:anywhere]">
              {copy.auth.login.configBody}
            </p>
            <Link
              to="/"
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'mt-4 min-h-11 w-full justify-center border-2 border-foreground/80 bg-background px-4 font-semibold whitespace-normal text-foreground shadow-ink hover:bg-muted pointer-fine:hover:translate-x-[2px] pointer-fine:hover:translate-y-[2px] pointer-fine:hover:shadow-none active:translate-x-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transform-none motion-reduce:transition-none',
              )}
            >
              {copy.auth.login.configHome}
            </Link>
          </section>
        </div>
      </main>
    </div>
  )
}
