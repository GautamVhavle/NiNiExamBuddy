import { defineConfig, devices } from '@playwright/test'

/**
 * Browser E2E config. The Vite dev server runs with fake public Auth0 values
 * (no real credentials) and the specs intercept the Auth0 hosted-page and API
 * network boundary deterministically in `e2e/support/auth0-mocks.ts`.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4179',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    reducedMotion: 'reduce',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4179 --strictPort',
    url: 'http://127.0.0.1:4179',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      VITE_AUTH0_DOMAIN: 'lightningzzz.us.auth0.com',
      VITE_AUTH0_CLIENT_ID: 'e2e-client-id',
      VITE_AUTH0_AUDIENCE: 'https://niniexambuddy.vercel.app/api',
    },
  },
})
