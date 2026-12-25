import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  E2E_AUTH0_EMAIL,
  E2E_CHAT_REPLY,
  deleteStoredSoul,
  installAuth0Mocks,
  readOnboardingFlag,
  readStoredSoul,
} from './support/auth0-mocks.ts'

async function waitForSplashClear(page: Page): Promise<void> {
  await page
    .locator('[data-slot="splash-screen"]')
    .waitFor({ state: 'detached', timeout: 15_000 })
  await page.waitForFunction(() => {
    const target = document.querySelector(
      '[data-slot="login-screen"], [data-slot="onboarding-flow"], [data-slot="chat-view"], [data-slot="page-shell"]',
    )
    return target !== null && target.closest('[inert]') === null
  })
}

async function expectStep(page: Page, stepId: string): Promise<void> {
  await expect(
    page.locator(`[data-slot="step-panel"][data-step-id="${stepId}"]`),
  ).toBeVisible()
  // The draft state machine holds a 700ms transition lock after each move;
  // let it release before clicking the next step's controls.
  await page.waitForTimeout(750)
}

function stepPanel(page: Page, stepId: string) {
  return page.locator(`[data-slot="step-panel"][data-step-id="${stepId}"]`)
}

async function pickChoice(page: Page, stepId: string, label: string): Promise<void> {
  const choice = stepPanel(page, stepId)
    .locator('[data-slot="questionnaire-choice"]')
    .filter({ hasText: label })
    .first()
  await expect(choice).toBeVisible()
  await choice.click()
  await expect(choice).toHaveAttribute('data-checked', '')
}

async function clickAdvance(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Aage', exact: true }).click()
}

/** Walks the complete mandatory onboarding flow from `/welcome` to the finale CTA. */
async function completeOnboarding(page: Page): Promise<void> {
  await expect(page.locator('[data-slot="onboarding-flow"]')).toBeVisible()

  await expectStep(page, 'name')
  await stepPanel(page, 'name').locator('input[autocomplete="nickname"]').fill('Riya')
  await pickChoice(page, 'name', 'Bas naam se')
  await clickAdvance(page)

  await expectStep(page, 'stage')
  await pickChoice(page, 'stage', 'College / University')
  // Single-choice cards auto-advance after the reaction hold.
  await expectStep(page, 'scary')

  await pickChoice(page, 'scary', 'Maths')
  await clickAdvance(page)

  await expectStep(page, 'strong')
  await pickChoice(page, 'strong', 'English')
  await clickAdvance(page)

  await expectStep(page, 'interests')
  await pickChoice(page, 'interests', 'Cricket')
  await clickAdvance(page)

  await expectStep(page, 'style')
  await pickChoice(page, 'style', 'Step-by-step')
  await expectStep(page, 'vibe')

  await clickAdvance(page)

  await expectStep(page, 'goal')
  // Goal is optional: use the explicit skip action.
  await page.getByRole('button', { name: 'Skip kar', exact: true }).click()

  await expectStep(page, 'buddy')
  await pickChoice(page, 'buddy', 'NiNi')
  await page.getByRole('button', { name: 'Admit kar do', exact: true }).click()

  await expect(page.locator('[data-slot="onboarding-finale"]')).toBeVisible({
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Chal padhte hain', exact: true }).click()
}

test('guest login preserves destination, onboarding lands on first chat, navigation re-verifies soul', async ({
  page,
}) => {
  const auth = await installAuth0Mocks(page)

  // A guest deep-link to a protected route is sent to `/login` only, with the
  // requested path kept in router state for already-onboarded returns.
  await page.goto('/characters')
  await expect(page).toHaveURL((url) => url.pathname === '/login')
  await waitForSplashClear(page)
  await expect(page.locator('[data-slot="login-screen"]')).toBeVisible()
  const requestedFrom = await page.evaluate(
    () =>
      (window.history.state as { usr?: { from?: string } } | null)?.usr?.from ?? null,
  )
  expect(requestedFrom).toBe('/characters')

  // Email helper explains hosted Auth0 account creation; no separate signup UI.
  await expect(
    page.getByText('Password ya naya account, dono Auth0 ke secure page pe.'),
  ).toBeVisible()
  await expect(
    page.locator(
      '[data-slot="login-screen"] a[href*="signup"], [data-slot="login-screen"] a[href*="sign-up"]',
    ),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: /sign\s?up|signup|naya account bana/i }),
  ).toHaveCount(0)
  await expect(page.locator('[data-slot="login-screen"]')).not.toContainText(/sign up/i)

  // Email login hands off to Auth0's hosted page, never a signup hint.
  await page.locator('[data-slot="login-screen"] input[type="email"]').fill(E2E_AUTH0_EMAIL)
  await page.locator('[data-slot="login-screen"] button[type="submit"]').click()

  await page.waitForURL((url) => url.pathname === '/welcome', { timeout: 20_000 })
  await expect(page.locator('[data-slot="onboarding-flow"]')).toBeVisible()

  const authorize = auth.authorizeRequests.at(-1)
  expect(authorize).toBeDefined()
  expect(authorize?.params.connection).toBe('Username-Password-Authentication')
  expect(authorize?.params.screen_hint).toBe('login')
  expect(authorize?.params.login_hint).toBe(E2E_AUTH0_EMAIL)
  expect(authorize?.params.redirect_uri).toBe('http://127.0.0.1:4179/callback')
  expect(authorize?.params.code_challenge_method).toBe('S256')
  expect(authorize?.params.nonce).toBeTruthy()
  expect(authorize?.params.state).toBeTruthy()
  expect(auth.tokenRequests.some((body) => body.grant_type === 'authorization_code')).toBe(true)

  // Completing the intro always opens the fresh first chat, never `/characters`.
  await completeOnboarding(page)
  await page.waitForURL((url) => /^\/c\/[^/]+$/.test(url.pathname), {
    timeout: 20_000,
  })
  await expect(page.locator('[data-slot="chat-view"]')).toBeVisible()
  await expect(page.getByText(E2E_CHAT_REPLY)).toBeVisible({ timeout: 15_000 })

  // Authoritative IndexedDB soul row and matching settings flag.
  await expect.poll(() => readStoredSoul(page)).toMatchObject({
    key: 'me',
    name: 'Riya',
    addressAs: 'naam',
    stage: 'college',
  })
  expect(await readOnboardingFlag(page)).toBe('done')

  // An onboarded learner can now reach the originally requested destination.
  await page.locator('a[href="/characters"]').first().click()
  await expect(page).toHaveURL((url) => url.pathname === '/characters')
  await expect(page.locator('[data-slot="page-shell-title"]')).toHaveText('Characters')
  await expect(page.locator('[data-slot="character-grid"]')).toBeVisible()

  // Freshness: drop the soul row but leave the localStorage flag `done`.
  await deleteStoredSoul(page)
  expect(await readOnboardingFlag(page)).toBe('done')
  await page.locator('a[href="/library"]').first().click()

  // The guard re-verifies on navigation and sends the stale-flag learner back
  // through mandatory onboarding, resetting the stale flag.
  await page.waitForURL((url) => url.pathname === '/welcome', { timeout: 15_000 })
  await expect.poll(() => readOnboardingFlag(page)).toBe('pending')
  await expect(page.locator('[data-slot="onboarding-flow"]')).toBeVisible()
  await expect.poll(() => readStoredSoul(page)).toBeNull()
})
