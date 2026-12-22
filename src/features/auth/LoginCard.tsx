import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircleIcon, ArrowLeftIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy, pickLine } from '@/copy'
import { Highlight } from '@/components/brand/Highlight'
import { Mascot } from '@/components/brand/Mascot'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { duration, ease, haptic, presets, useMotionPrefs } from '@/lib/motion'
import { GoogleIcon } from './GoogleIcon'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type PendingAction = 'google' | 'email' | 'signup' | null

export type LoginHandlers = {
  google: () => Promise<void>
  email: (email: string) => Promise<void>
  signup: (email: string | null) => Promise<void>
}

export type LoginCardProps = {
  handlers: LoginHandlers
  /** Auth0 / callback error from the last attempt. */
  error?: boolean
  /** Preview-only pending state for /dev/kitchen-sink; real flows start idle. */
  initialPending?: PendingAction
  className?: string
}

const inkButtonClass = cn(
  'min-h-11 w-full justify-center gap-2.5 rounded-xl border-2 border-foreground/80 px-4 py-2 text-sm font-semibold whitespace-normal',
  'shadow-ink pointer-fine:hover:translate-x-[2px] pointer-fine:hover:translate-y-[2px] pointer-fine:hover:shadow-none',
  'active:translate-x-0.5 active:translate-y-0.5 active:shadow-none',
  'motion-reduce:transform-none motion-reduce:transition-none',
)

function RedirectingLine({
  active,
  action,
}: {
  active: boolean
  action: Exclude<PendingAction, null>
}) {
  const line = pickLine(copy.auth.experience.redirecting, `auth-redirecting-${action}`)
  return (
    <AnimatePresence initial={false}>
      {active ? (
        <motion.p
          key="redirecting"
          role="status"
          aria-live="polite"
          data-slot="auth-redirecting"
          data-action={action}
          variants={presets.fadeSwap}
          initial="initial"
          animate="animate"
          exit="exit"
          className="min-w-0 text-center font-hand text-sm leading-snug text-muted-foreground wrap-break-word"
        >
          {line}
        </motion.p>
      ) : null}
    </AnimatePresence>
  )
}

/**
 * Branded login card (docs/design-system.md §7): NiNi peeking over a paper
 * card with Google, email and signup actions. Presentational: the container
 * supplies the Auth0 redirect handlers, so the kitchen sink can render it too.
 */
export function LoginCard({
  handlers,
  error = false,
  initialPending = null,
  className,
}: LoginCardProps) {
  const titleId = useId()
  const emailId = useId()
  const emailErrorId = useId()
  const errorRef = useRef<HTMLDivElement>(null)
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState<PendingAction>(initialPending)
  const [localError, setLocalError] = useState(false)
  const [errorNonce, setErrorNonce] = useState(0)
  const { reduced } = useMotionPrefs()

  const showError = error || localError
  const trimmedEmail = email.trim()
  const emailValid = EMAIL_PATTERN.test(trimmedEmail)
  const emailError = submitted && !emailValid
  const busy = pending !== null

  useEffect(() => {
    if (errorNonce === 0) return
    errorRef.current?.focus({ preventScroll: true })
  }, [errorNonce])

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
      setErrorNonce((value) => value + 1)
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
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: duration.base, ease: ease.out }}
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

          <ul
            data-slot="trust-chips"
            className="flex flex-wrap items-center justify-center gap-1.5"
          >
            {copy.auth.experience.trustChips.map((chip, index) => (
              <li
                key={chip}
                className={cn(
                  'inline-flex max-w-full min-w-0 items-center rounded-md border-2 border-foreground/70 px-2 py-0.5 font-hand text-xs leading-tight font-bold shadow-ink',
                  index === 0 && 'bg-hl-1 text-hl-ink',
                  index === 1 && 'bg-sticky text-foreground',
                  index === 2 && 'bg-hl-3 text-hl-ink',
                )}
              >
                <span className="min-w-0 wrap-break-word">{chip}</span>
              </li>
            ))}
          </ul>

          {showError ? (
            <div
              ref={errorRef}
              role="alert"
              tabIndex={-1}
              data-slot="login-error-note"
              className="flex items-start gap-2.5 rounded-xl border-2 border-destructive/70 bg-destructive/10 px-3 py-2.5 text-left text-foreground shadow-ink outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-ring"
            >
              <AlertCircleIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-destructive"
              />
              <div className="min-w-0">
                <p className="font-hand text-sm leading-snug font-bold text-destructive wrap-break-word">
                  {copy.auth.login.errorTitle}
                </p>
                <p className="text-sm leading-snug text-foreground wrap-break-word">
                  {copy.auth.login.errorBody}
                </p>
              </div>
            </div>
          ) : null}

          <Button
            type="button"
            variant="outline"
            disabled={busy}
            aria-busy={pending === 'google' ? true : undefined}
            onClick={() => void run('google', handlers.google)}
            className={cn(inkButtonClass, 'bg-background text-foreground hover:bg-muted')}
          >
            {pending === 'google' ? (
              <Spinner aria-hidden="true" className="size-4" />
            ) : (
              <GoogleIcon className="size-4" />
            )}
            <span className="min-w-0 text-center wrap-break-word">
              {pending === 'google' ? copy.auth.login.redirecting : copy.auth.login.google}
            </span>
          </Button>
          <RedirectingLine active={pending === 'google'} action="google" />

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
              aria-busy={pending === 'email' ? true : undefined}
              className="min-h-11 w-full justify-center gap-2 px-4 py-2"
            >
              {pending === 'email' ? <Spinner aria-hidden="true" className="size-4" /> : null}
              <span className="min-w-0 text-center wrap-break-word">
                {pending === 'email' ? copy.auth.login.redirecting : copy.auth.login.emailContinue}
              </span>
            </Button>
            <RedirectingLine active={pending === 'email'} action="email" />
          </form>

          <p className="flex min-w-0 flex-wrap items-center justify-center gap-x-1 text-center font-hand text-sm text-muted-foreground">
            <span className="min-w-0">{copy.auth.login.signupLead}</span>
            <button
              type="button"
              disabled={busy}
              aria-busy={pending === 'signup' ? true : undefined}
              onClick={handleSignup}
              className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-md px-1.5 font-bold text-primary underline underline-offset-4 outline-none transition-colors ease-out hover:text-primary/80 focus-visible:inset-ring-2 focus-visible:inset-ring-ring disabled:opacity-50 motion-reduce:transition-none"
            >
              {pending === 'signup' ? <Spinner aria-hidden="true" className="size-3.5" /> : null}
              <span className="min-w-0 wrap-break-word">
                {pending === 'signup' ? copy.auth.login.redirecting : copy.auth.login.signup}
              </span>
            </button>
          </p>
          <RedirectingLine active={pending === 'signup'} action="signup" />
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
