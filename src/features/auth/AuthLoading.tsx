import { copy } from '@/copy'
import { Mascot } from '@/components/brand/Mascot'
import { Spinner } from '@/components/ui/spinner'

/** Full-screen branded state while the SDK resolves the session or scope. */
export function AuthLoading() {
  return (
    <div
      data-slot="auth-loading"
      role="status"
      aria-live="polite"
      className="flex min-h-dvh w-full flex-col items-center justify-center gap-4 bg-background px-4 text-foreground"
    >
      <Mascot size="xl" mood="curious" className="size-24 border-2 border-foreground/80 shadow-ink" />
      <div className="flex max-w-xs flex-col items-center gap-1 text-center">
        <p className="font-display text-xl leading-tight text-foreground">{copy.auth.loading.title}</p>
        <p className="font-hand text-sm leading-snug text-muted-foreground">
          {copy.auth.loading.subtitle}
        </p>
      </div>
      <Spinner aria-hidden="true" className="size-4 text-muted-foreground" />
      <span className="sr-only">{copy.auth.loading.aria}</span>
    </div>
  )
}
