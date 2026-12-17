import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { AlertCircleIcon, ArrowLeftIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { Highlight } from '@/components/brand/Highlight'
import { Mascot } from '@/components/brand/Mascot'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { haptic, presets } from '@/lib/motion'
import { GoogleIcon } from './GoogleIcon'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type PendingAction = 'google' | 'email' | 'signup' | null

export type LoginHandlers = {
  google: () => Promise<void>
  email: (email: string) => Promise<void>
  signup: (email: string | null) => Promise<void>
}

export type LoginCardProps = {
  handlers: LoginHandlers
  /** Auth0 / callback error from the last attempt. */
  error?: boolean
  className?: string
}

const inkButtonClass = cn(
  'h-11 w-full justify-center gap-2.5 rounded-xl border-2 border-foreground/80 px-4 text-sm font-semibold',
  'shadow-ink hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none',
  'active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
  'motion-reduce:transform-none motion-reduce:transition-none',
)

/**
 * Branded login card (docs/design-system.md §7): NiNi peeking over a paper
 * card with Google, email and signup actions. Presentational: the container
 * supplies the Auth0 redirect handlers, so the kitchen sink can render it too.
 */
export function LoginCard({ handlers, error = false, className }: LoginCardProps) {
  const titleId = useId()
  const emailId = useId()
  const emailErrorId = useId()
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState<PendingAction>(null)
  const [localError, setLocalError] = useState(false)

  const showError = error || localError
  const trimmedEmail = email.trim()
  const emailValid = EMAIL_PATTERN.test(trimmedEmail)
  const emailError = submitted && !emailValid
  const busy = pending !== null

  const run = async (action: Exclude<PendingAction, null>, start: () => Promise<void>) => {
    if (busy) return
    setPending(action)
    setLocalError(false)
    haptic('tap')
    try {
      await start()
      setPending(null)
    } catch {
      setPending(null)
      setLocalError(true)
    }
  }

  const handleEmailSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    if (!emailValid) {
      haptic('error')
      return
    }
    void run('email', () => handlers.email(trimmedEmail))
  }

  const handleSignup = () => {
    setSubmitted(true)
    void run('signup', () => handlers.signup(emailValid ? trimmedEmail : null))
  }

  return (
    <motion.div
      variants={presets.enterUp}
      initial="hidden"
      animate="visible"
      className={cn('relative', className)}
    >
      <div className="relative z-10 flex justify-center">
        <Mascot
          size="xl"
          mood="idle"
          interactive
          className="size-24 border-2 border-foreground/80 shadow-ink sm:size-28"
        />
      </div>

      <section
        aria-labelledby={titleId}
        className="relative -mt-11 rounded-[1.75rem] border-2 border-foreground/80 bg-paper px-5 pt-16 pb-6 text-foreground shadow-ink sm:px-7"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5 text-center">
            <h1
              id={titleId}
              className="font-display text-[1.65rem] leading-tight text-foreground sm:text-3xl"
            >
              {copy.auth.login.title}{' '}
              <Highlight colorIndex={1}>{copy.auth.login.titleHighlight}</Highlight>
            </h1>
            <p className="font-hand text-base leading-snug text-muted-foreground">
              {copy.auth.login.subtitle}
            </p>
          </div>

          {showError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-left text-destructive"
            >
              <AlertCircleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">{copy.auth.login.errorTitle}</p>
                <p className="text-sm leading-snug">{copy.auth.login.errorBody}</p>
              </div>
            </div>
          ) : null}

          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void run('google', handlers.google)}
            className={cn(inkButtonClass, 'bg-background text-foreground hover:bg-muted')}
          >
            {pending === 'google' ? (
              <Spinner aria-hidden="true" className="size-4" />
            ) : (
              <GoogleIcon className="size-4" />
            )}
            <span className="min-w-0 truncate">
              {pending === 'google' ? copy.auth.login.redirecting : copy.auth.login.google}
            </span>
          </Button>

          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            <span className="font-hand text-sm text-muted-foreground">
              {copy.auth.login.orEmail}
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleEmailSubmit} noValidate className="flex flex-col gap-2">
            <Field data-invalid={emailError ? true : undefined} className="min-w-0 gap-1.5">
              <FieldLabel htmlFor={emailId}>{copy.auth.login.emailLabel}</FieldLabel>
              <Input
                id={emailId}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={copy.auth.login.emailPlaceholder}
                value={email}
                disabled={busy}
                aria-invalid={emailError || undefined}
                aria-describedby={emailError ? emailErrorId : undefined}
                onChange={(event) => setEmail(event.target.value)}
                className="h-11 rounded-xl border-2 bg-background px-3 text-base md:text-base"
              />
              {emailError ? (
                <FieldError id={emailErrorId}>{copy.auth.login.emailInvalid}</FieldError>
              ) : (
                <FieldDescription className="font-hand text-sm text-muted-foreground">
                  {copy.auth.login.passwordNote}
                </FieldDescription>
              )}
            </Field>

            <Button
              type="submit"
              variant="stamp"
              disabled={busy}
              className="min-h-11 w-full justify-center gap-2 px-4"
            >
              {pending === 'email' ? <Spinner aria-hidden="true" className="size-4" /> : null}
              <span className="min-w-0 truncate">
                {pending === 'email' ? copy.auth.login.redirecting : copy.auth.login.emailContinue}
              </span>
            </Button>
          </form>

          <p className="text-center font-hand text-sm text-muted-foreground">
            {copy.auth.login.signupLead}{' '}
            <button
              type="button"
              disabled={busy}
              onClick={handleSignup}
              className="font-bold text-primary underline underline-offset-4 outline-none hover:text-primary/80 focus-visible:rounded focus-visible:inset-ring-2 focus-visible:inset-ring-ring disabled:opacity-50"
            >
              {pending === 'signup' ? copy.auth.login.redirecting : copy.auth.login.signup}
            </button>
          </p>
        </div>
      </section>

      <div className="mt-5 flex justify-center">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:inset-ring-2 focus-visible:inset-ring-ring"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          {copy.auth.login.backHome}
        </Link>
      </div>
    </motion.div>
  )
}
