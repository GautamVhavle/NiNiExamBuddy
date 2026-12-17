import { Link } from 'react-router'
import { copy } from '@/copy'
import { Mascot } from '@/components/brand/Mascot'
import { buttonVariants } from '@/components/ui/button'

/** Shown instead of the auth tree when VITE_AUTH0_* build env is missing. */
export function AuthConfigMissing() {
  return (
    <div
      data-slot="auth-config-missing"
      className="flex min-h-dvh w-full flex-col items-center justify-center gap-4 bg-background px-4 text-foreground"
    >
      <Mascot size="xl" mood="sad" className="size-24 border-2 border-foreground/80 shadow-ink" />
      <div className="flex max-w-sm flex-col items-center gap-1.5 text-center">
        <h1 className="font-display text-xl leading-tight text-foreground">
          {copy.auth.login.configTitle}
        </h1>
        <p className="font-hand text-sm leading-snug text-muted-foreground">
          {copy.auth.login.configBody}
        </p>
      </div>
      <Link to="/" className={buttonVariants({ variant: 'outline', className: 'min-h-11' })}>
        {copy.auth.login.configHome}
      </Link>
    </div>
  )
}
