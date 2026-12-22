import { Link, useLocation } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import { copy } from '@/copy'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
import { LoginCard } from './LoginCard'
import type { LoginHandlers } from './LoginCard'

const DATABASE_CONNECTION = 'Username-Password-Authentication'
const GOOGLE_CONNECTION = 'google-oauth2'

export type LoginScreenProps = {
  /** Same-origin path to open after Auth0 returns through `/callback`. */
  returnTo: string
}

/**
 * Public entry screen at `/login`: branded Google + email gate in front of
 * Auth0 Universal Login. Passwords and Google consent are handled on Auth0's
 * hosted page, never in this app.
 */
export function LoginScreen({ returnTo }: LoginScreenProps) {
  const { loginWithRedirect, error } = useAuth0()
  const location = useLocation()
  const queryError = new URLSearchParams(location.search).has('error')

  const handlers: LoginHandlers = {
    google: () =>
      loginWithRedirect({
        authorizationParams: { connection: GOOGLE_CONNECTION },
        appState: { returnTo },
      }),
    email: (value) =>
      loginWithRedirect({
        authorizationParams: {
          connection: DATABASE_CONNECTION,
          screen_hint: 'login',
          login_hint: value,
        },
        appState: { returnTo },
      }),
    signup: (value) =>
      loginWithRedirect({
        authorizationParams: {
          connection: DATABASE_CONNECTION,
          screen_hint: 'signup',
          ...(value ? { login_hint: value } : {}),
        },
        appState: { returnTo },
      }),
  }

  return (
    <div
      data-slot="login-screen"
      className="relative flex min-h-dvh w-full flex-col bg-background text-foreground"
    >
      <ThemeDoodles scene="login" className="absolute inset-0 opacity-50" />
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
        <LoginCard handlers={handlers} error={Boolean(error) || queryError} />
      </main>
    </div>
  )
}
