import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import {
  resolveAuthenticatedDestination,
  resolveLandingEntry,
  resolveOnboardingFromSoul,
  resolvePostOnboardingDestination,
  resolveProtectedAccess,
} from '../../src/features/auth/entry-guard.ts'

function blockAfter(source: string, marker: string, opener = '[', closer = ']'): string {
  const markerIndex = source.indexOf(marker)
  assert.notEqual(markerIndex, -1, `marker not found: ${marker}`)
  const start = source.indexOf(opener, markerIndex + marker.length)
  assert.notEqual(start, -1, `opening ${opener} not found after: ${marker}`)
  let depth = 0
  for (let index = start; index < source.length; index += 1) {
    const char = source[index]
    if (char === opener) depth += 1
    else if (char === closer) {
      depth -= 1
      if (depth === 0) return source.slice(start, index + 1)
    }
  }
  throw new Error(`unbalanced ${opener}${closer} after: ${marker}`)
}

describe('entry guard policy', () => {
  it('always sends guests to login regardless of local onboarding flags', () => {
    for (const onboarding of ['checking', 'pending', 'skipped', 'done'] as const) {
      assert.equal(resolveProtectedAccess(false, onboarding), 'login', onboarding)
    }
  })

  it('only allows authenticated learners whose onboarding is verified done', () => {
    assert.equal(resolveProtectedAccess(true, 'checking'), 'checking')
    assert.equal(resolveProtectedAccess(true, 'pending'), 'onboarding')
    // Legacy `skipped` is not a bypass: it must go through onboarding too.
    assert.equal(resolveProtectedAccess(true, 'skipped'), 'onboarding')
    assert.equal(resolveProtectedAccess(true, 'done'), 'allow')
  })

  it('treats only a real soul row as completed onboarding', () => {
    assert.equal(resolveOnboardingFromSoul(true), 'done')
    assert.equal(resolveOnboardingFromSoul(false), 'pending')
  })

  it('signed-in learners without onboarding go to /welcome, not their clicked page', () => {
    for (const onboarding of ['checking', 'pending', 'skipped'] as const) {
      assert.equal(resolveAuthenticatedDestination(onboarding, '/characters'), '/welcome')
      assert.equal(resolveAuthenticatedDestination(onboarding, '/chat'), '/welcome')
      assert.equal(resolveAuthenticatedDestination(onboarding, '/settings'), '/welcome')
    }
    assert.equal(resolveAuthenticatedDestination('done', '/characters'), '/characters')
    assert.equal(resolveAuthenticatedDestination('done', '/chat'), '/chat')
  })

  it('landing CTAs only offer /chat to returning onboarded learners', () => {
    assert.deepEqual(resolveLandingEntry('done'), { to: '/chat', returning: true })
    for (const onboarding of ['checking', 'pending', 'skipped'] as const) {
      assert.deepEqual(resolveLandingEntry(onboarding), {
        to: '/welcome',
        returning: false,
      })
    }
  })

  it('completing onboarding lands on the new first chat', () => {
    assert.equal(resolvePostOnboardingDestination('abc123'), '/c/abc123')
    assert.equal(resolvePostOnboardingDestination('  thread-1  '), '/c/thread-1')
    assert.equal(resolvePostOnboardingDestination('a/b?c'), '/c/a%2Fb%3Fc')
    assert.equal(resolvePostOnboardingDestination('   '), '/welcome')
  })

  it('router wraps every app route with auth + onboarding guards', () => {
    const routerSource = readFileSync(
      new URL('../../src/app/router.tsx', import.meta.url),
      'utf8',
    )
    const authBlock = blockAfter(routerSource, "import('@/features/auth/RequireAuth')")
    const onboardingBlock = blockAfter(
      routerSource,
      "import('@/features/auth/RequireOnboarding')",
    )
    const shellBlock = blockAfter(routerSource, 'const shellRoutes: RouteObject[] =')

    // RequireAuth owns both the onboarding gate and the `/welcome` route.
    assert.match(authBlock, /\/features\/auth\/RequireOnboarding/)
    assert.match(authBlock, /path:\s*'welcome'/)

    // RequireOnboarding wraps the shell, quiz and standalone studio viewer.
    assert.match(onboardingBlock, /shellRoutes/)
    assert.match(onboardingBlock, /path:\s*'quiz'/)
    assert.match(onboardingBlock, /path:\s*'studio\/:kind\/:id'/)
    assert.doesNotMatch(onboardingBlock, /path:\s*'welcome'/)

    // Every app shell route (including wildcard/not-found) lives in shellRoutes.
    for (const path of [
      'chat',
      'c/:threadId',
      'library',
      'characters',
      'characters/new',
      'characters/:id',
      'chats',
      'f/:folderId',
      'progress',
      'games',
      'cheatsheets',
      'visualisations',
      'flashcards',
      'settings/:section?',
      '*',
    ]) {
      assert.ok(
        shellBlock.includes(`path: '${path}'`),
        `expected shellRoutes to contain ${path}`,
      )
    }
  })

  it('onboarding route cannot be skipped and guards use the real auth state', () => {
    const welcomeSource = readFileSync(
      new URL('../../src/features/soul/WelcomeRoute.tsx', import.meta.url),
      'utf8',
    )
    const requireSource = readFileSync(
      new URL('../../src/features/auth/RequireOnboarding.tsx', import.meta.url),
      'utf8',
    )
    assert.match(welcomeSource, /allowSkip=\{false\}/)
    assert.match(welcomeSource, /resolvePostOnboardingDestination\(result\.threadId\)/)
    assert.match(requireSource, /resolveProtectedAccess\(isAuthenticated, onboarding\)/)

    // Freshness: verification is keyed to location.key and fails closed while
    // checking, while RequireOnboarding hides/inerts an allowed shell instead
    // of unmounting it during per-navigation re-checks.
    const gateSource = readFileSync(
      new URL('../../src/features/soul/onboarding-gate.ts', import.meta.url),
      'utf8',
    )
    const chatRouteSource = readFileSync(
      new URL('../../src/features/chat/ChatRoute.tsx', import.meta.url),
      'utf8',
    )
    assert.match(gateSource, /useLocation\(\)/)
    assert.match(gateSource, /locationKey/)
    assert.match(gateSource, /verified\.key !== locationKey/)
    assert.match(gateSource, /\[locationKey, flag\]/)
    assert.match(requireSource, /allowedOnce/)
    assert.match(requireSource, /style=\{HIDDEN_OUTLET\}/)
    assert.match(requireSource, /inert/)
    assert.match(requireSource, /aria-hidden="true"/)
    assert.match(requireSource, /<RouteLoadingScene \/>/)
    assert.match(chatRouteSource, /allowedId/)
    assert.match(chatRouteSource, /keepMountedWhileChecking/)
  })

  it('landing entry CTAs go straight to login with the requested path and no signup UI', () => {
    const entryLinkSource = readFileSync(
      new URL('../../src/features/landing/EntryLink.tsx', import.meta.url),
      'utf8',
    )
    const landingSource = readFileSync(
      new URL('../../src/features/landing/LandingRoute.tsx', import.meta.url),
      'utf8',
    )
    const loginScreenSource = readFileSync(
      new URL('../../src/features/auth/LoginScreen.tsx', import.meta.url),
      'utf8',
    )
    const loginCardSource = readFileSync(
      new URL('../../src/features/auth/LoginCard.tsx', import.meta.url),
      'utf8',
    )

    assert.match(entryLinkSource, /to="\/login"/)
    assert.match(entryLinkSource, /state=\{\{ from: to \}\}/)
    assert.match(landingSource, /<EntryLink/)
    assert.doesNotMatch(landingSource, /loginNote|account\.signup/)
    assert.doesNotMatch(loginScreenSource, /screen_hint:\s*'signup'|signup:/)
    assert.doesNotMatch(loginCardSource, /signupLead|handlers\.signup|pending === 'signup'/)

    // Email helper clarifies hosted Auth0 password + new-account creation.
    const copySource = readFileSync(new URL('../../src/copy/index.ts', import.meta.url), 'utf8')
    const noteMatch = copySource.match(/passwordNote:\s*'([^']+)'/)
    assert.ok(noteMatch, 'passwordNote copy exists')
    assert.match(noteMatch[1], /Auth0/)
    assert.match(noteMatch[1], /naya account/i)
  })
})
