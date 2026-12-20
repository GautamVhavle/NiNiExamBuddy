import { Link } from 'react-router'
import { cn } from 'cn'
import { copy } from '@/copy'
import { Mascot } from '@/components/brand/Mascot'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
import { buttonVariants } from '@/components/ui/button'

/** Shown instead of the auth tree when VITE_AUTH0_* build env is missing. */
export function AuthConfigMissing() {
  return (
    <div
      data-slot="auth-config-missing"
      className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-background px-4 py-10 text-foreground"
    >
      <ThemeDoodles scene="empty" className="absolute inset-0 opacity-40" />
      <div className="relative flex w-full max-w-sm flex-col items-center">
        <div className="relative z-10 flex justify-center">
          <Mascot
            size="xl"
            mood="sad"
            decorative
            className="size-24 border-2 border-foreground/80 shadow-ink sm:size-28"
          />
        </div>
        <section className="-mt-11 w-full rounded-[1.75rem] border-2 border-foreground/80 bg-paper px-5 pt-16 pb-6 text-center text-foreground shadow-ink sm:px-7">
          <h1 className="font-display text-xl leading-tight text-foreground wrap-break-word">
            {copy.auth.login.configTitle}
          </h1>
          <p className="mt-2 font-hand text-sm leading-snug text-muted-foreground [overflow-wrap:anywhere]">
            {copy.auth.login.configBody}
          </p>
          <Link
            to="/"
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'mt-4 min-h-11 w-full justify-center border-2 border-foreground/80 bg-background px-4 font-semibold text-foreground shadow-ink hover:translate-x-[2px] hover:translate-y-[2px] hover:bg-muted hover:shadow-none active:translate-x-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transform-none motion-reduce:transition-none',
            )}
          >
            {copy.auth.login.configHome}
          </Link>
        </section>
      </div>
    </div>
  )
}
