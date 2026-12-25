# Auth/Onboarding Entry Polish, Freshness, E2E and CI — Implementation Plan

> **For agentic workers:** Execute the tasks below in order. Every task ends with a checkable verification step. Steps use `- [ ]` checkboxes for tracking.

**Goal:** Close the five remaining gaps from the December 25 audit: clarify email login/new-account creation on Auth0's hosted page without adding in-app signup UI, document the Auth0 signup policy, re-verify onboarding on every navigation while failing closed, add real-browser Playwright E2E coverage with deterministic Auth0/API mocks, and restore the missing GitHub Actions CI workflow.

**Architecture:** Keep Auth0 Universal Login as the only auth surface. `useOnboardingStatus` remains the single source of truth (IndexedDB soul row) but now keys each verification to `location.key`, returning `checking` synchronously on a new location and re-verifying before an app destination is shown. `RequireOnboarding` preserves the mounted chat shell across the `/chat` -> `/c/:threadId` draft handoff while blocking the destination (`hidden`/`inert` + loading scene) during the check. Playwright runs the Vite dev server with public test Auth0 env values and mocks Auth0 `/authorize`, `/oauth/token`, and `/api/chat` at the browser network boundary; no real credentials or secrets are needed.

**Tech Stack:** React 19, React Router 8, Auth0 SPA SDK 2.x, Dexie/IndexedDB, Vite 8, Node 22 test runner (`tsx`), Playwright Test, GitHub Actions.

**Spec / evidence:** `src/features/soul/onboarding-gate.ts`, `src/features/auth/RequireOnboarding.tsx`, `src/features/chat/ChatRoute.tsx`, `src/features/soul/WelcomeRoute.tsx`, `src/features/auth/LoginScreen.tsx`, `src/features/auth/LoginCard.tsx`, `src/copy/index.ts`, `docs/operations.md`, `docs/copy-deck.md`, `docs/design-system.md`, `shared/__tests__/entry-guard.test.ts`, `docs/plans/2026-12-25-security-audit-hardening.md`.

## Gap evidence

| # | Gap | Evidence | Fix task |
| --- | --- | --- | --- |
| 1 | `/login` email helper mentions only password, not that new accounts are created on Auth0's page; no explanation in UI/docs that hosted signup stays enabled. | `copy.auth.login.passwordNote` is `Password Auth0 ke secure page pe lagega.`; `docs/operations.md` auth flow says no separate signup action but not where signup lives. | T2 |
| 2 | Auth0 tenant signup policy is external and can drift; repo should document the invariant and test no separate signup UI appears. | Hosted tenant exposes `Don't have an account? Sign up`; no Auth0 Management API credentials in repo. | T2 |
| 3 | `useOnboardingStatus` only verifies on mount, flag change, focus and visibility; ordinary route navigation can keep a stale `done` status. | `src/features/soul/onboarding-gate.ts` has no `useLocation` dependency. | T3 |
| 4 | No app-level browser E2E; unit tests are static/pure and cannot prove login -> soul -> welcome -> `/c/:threadId` or navigation freshness. | No Playwright config/tests; Playwright 1.66.1 and Chromium are available offline. | T4 |
| 5 | `.github/workflows/ci.yml` exists only on local branch `preserve/ci-workflow` (`b7924be`), not `main`. | `git show preserve/ci-workflow:.github/workflows/ci.yml`; `main` lacks the file. | T5 |

## External constraints (not solvable in repo alone)

- **Auth0 tenant signup UI:** The repo has no Auth0 Management API token/CLI session. Keep signup enabled on Auth0's hosted page, never add a separate in-app signup screen/button/`screen_hint: 'signup'`, and document the tenant dashboard setting in `docs/operations.md`.
- **GitHub workflow scope:** Local `gh` token scopes are `gist`, `read:org`, `repo` (no `workflow`). Commits touching `.github/workflows/*` cannot be pushed to `origin/main` until the token gains `workflow` (`gh auth refresh -h github.com -s workflow`) or the file is uploaded with a workflow-scoped token. Keep the CI commit separate so the app fixes can be pushed and deployed first.
- **Real Auth0 credentials:** E2E uses deterministic network mocks at the Auth0 hosted boundary, not production login credentials.

## Global constraints

- Never print or commit `.env.local` or any secret. E2E uses fake public `VITE_AUTH0_*` values via Playwright `webServer.env`.
- Guests never enter `/welcome` or app routes; requested paths stay on `/login` state and signed-in not-onboarded users go to `/welcome`.
- Completing onboarding always lands on `/c/<threadId>` (never the original CTA destination).
- `/login` is the only auth entry; no in-app signup UI, no `screen_hint: 'signup'`, no helper note in landing menu, no duplicate final CTA.
- Keep README under 26,000 bytes; run `npm run check:readme`.
- Keep `ChatView` mounted across the `/chat` -> `/c/:threadId` draft handoff.
- Verification commands: `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run check:readme`, `npm run test:e2e`.

---

### Task 1: Plan document and baseline

**Files:** Create `docs/plans/2026-12-25-auth-onboarding-ci-e2e.md`.

- [x] Record the five gaps, architecture, external blockers and exact verification commands (this document).
- [x] Confirm baseline typecheck/tests/lint/build/readme pass before edits.

### Task 2: Email login/signup clarity and Auth0 policy docs

**Files:**
- Modify `src/copy/index.ts` (`copy.auth.login.passwordNote`)
- Modify `docs/copy-deck.md` (Login note)
- Modify `docs/operations.md` (Auth0 signup policy and hosted-page ownership)
- Modify `docs/design-system.md` (`/login` card note and signup policy)
- Modify `shared/__tests__/entry-guard.test.ts` (structural assertions for copy + no signup UI + hosted login hint)

**Interfaces:**
- `copy.auth.login.passwordNote = 'Password ya naya account, dono Auth0 ke secure page pe.'`
- `LoginScreen` keeps `screen_hint: 'login'` on the email redirect and no `signup` action; Google and email both call `loginWithRedirect`.

- [x] **Step 1:** Update `passwordNote` to state clearly that both password entry and new account creation happen on Auth0's secure hosted page.
- [x] **Step 2:** Sync `docs/copy-deck.md` Login section, `docs/design-system.md` Login note, and add an Auth0 signup policy subsection to `docs/operations.md`: signup stays hosted on the tenant (`/u/signup` via Auth0 Universal Login), app never collects passwords or renders a separate signup form/button, disabling signup is a tenant dashboard setting, and app code must not send `screen_hint: 'signup'`.
- [x] **Step 3:** Extend `shared/__tests__/entry-guard.test.ts` to import `copy` (or read source) and assert `passwordNote` mentions Auth0 and `naya account`, while `/login` source still has no `screen_hint: 'signup'`, no signup action, and no `signup:/signupLead` UI.
- [x] **Step 4:** Run `npm test` and `npm run typecheck`.

### Task 3: Onboarding freshness on every navigation

**Files:**
- Modify `src/features/soul/onboarding-gate.ts`
- Modify `src/features/auth/RequireOnboarding.tsx`
- Modify `src/features/chat/ChatRoute.tsx`
- Modify `shared/__tests__/entry-guard.test.ts` (structural/unit assertions for location-keyed verification and fail-closed guard)
- Update comments/docs (`docs/design-system.md`, `docs/operations.md`) describing navigation freshness.

**Interfaces:**
- `useOnboardingStatus(): OnboardingStatus` reads `useLocation().key`, stores `{ key, status }` verification, returns `'checking'` whenever the verified key does not match the current location key, and re-runs `reconcileOnboarding()` on location key, settings flag change, focus and visibility. It never clears a matching verification during silent focus/flag rechecks; a `done` verified status is downgraded to `'checking'` if the persisted flag is not `done`.
- `RequireOnboarding`: once an allowed shell has rendered, a subsequent `checking` on navigation keeps `<Outlet />` mounted but `hidden`/`inert`/`aria-hidden` with `<RouteLoadingScene />` shown until re-verified; initial checks without a prior allow render only `<RouteLoadingScene />`. `onboarding` redirects to `/welcome`, `login` to `/login`.
- `ChatRoute`: keeps its defense-in-depth onboarding check but does not unmount an already-done `ChatView` during the brief `checking` state of a self-initiated draft handoff when the parent gate is preserving the subtree; first mount/checking still shows skeleton, pending still redirects to `/welcome`.

- [x] **Step 1:** Update `useOnboardingStatus` to derive status from verified `{key, status}` keyed by `location.key`; fail closed (`checking`) on mismatch; keep focus/visibility/flag reconciliation; keep the flag guard.
- [x] **Step 2:** Update `RequireOnboarding` to show loading during checking and hide/inert the existing shell instead of unmounting it after first allow.
- [x] **Step 3:** Update `ChatRoute` to preserve the live `ChatView` during the checking transition after it has already rendered allowed chat, while retaining skeleton/redirect behavior for cold mounts and unverified states.
- [x] **Step 4:** Add tests in `shared/__tests__/entry-guard.test.ts` asserting `onboarding-gate.ts` uses `useLocation`, keys verified state by location key, derives `checking` on mismatch, and `RequireOnboarding` fails closed with `RouteLoadingScene` / `hidden`+`inert`; plus pure guard tests remain.
- [x] **Step 5:** Run `npm run typecheck`, `npm test`, `npm run lint`.

### Task 4: Playwright browser E2E with deterministic Auth0/API mocks

**Files:**
- Modify `package.json`, `package-lock.json` (add `@playwright/test` devDependency and `test:e2e` script)
- Create `playwright.config.ts`
- Create `e2e/auth-onboarding.spec.ts`
- Create `e2e/support/auth0-mocks.ts` (route helpers: Auth0 authorize redirect, token response, JWT builder, `/api/chat` SSE, soul cleanup)
- Update `.gitignore` (Playwright report/test-results if needed)
- Update `docs/operations.md` / `docs/repository-guide.md` / `docs/plans/2026-12-25-security-audit-hardening.md` E2E testing notes as needed

**Interfaces:**
- `playwright.config.ts`: `testDir: './e2e'`, `use.baseURL = 'http://127.0.0.1:4179'`, `webServer.command = 'npm run dev -- --host 127.0.0.1 --port 4179 --strictPort'`, `webServer.env` with `VITE_AUTH0_DOMAIN=lightningzzz.us.auth0.com`, `VITE_AUTH0_CLIENT_ID=e2e-client-id`, `VITE_AUTH0_AUDIENCE=https://niniexambuddy.vercel.app/api`, `reuseExistingServer: !process.env.CI`, headless Chromium project.
- Mock authorize URL handler parses `state`/`nonce`/`redirect_uri`, redirects to `${redirect_uri}?code=e2e-code&state=${state}`; token handler accepts JSON/form body and returns a signed-shape RS256 ID token with matching `iss`, `aud`, `nonce`, `sub=auth0|e2e-learner`, `email`, `exp`, `iat`, plus access/refresh tokens and CORS headers (and OPTIONS 204); `/api/chat` returns a valid UI message SSE stream.

- [x] **Step 1:** Install `@playwright/test@1.66.1` offline and add config/scripts; verify Chromium executable is detected.
- [x] **Step 2:** Write mocks and first E2E: guest direct `/characters` -> `/login` preserving requested path; `/login` shows updated note and no signup UI; sign in via email/Google mock -> Auth0 callback -> no soul -> `/welcome` -> complete all 9 onboarding steps -> finale -> `/c/<threadId>` (not `/characters`); verify IndexedDB soul row + settings flag `done`; then navigating to `/characters` succeeds as onboarded.
- [x] **Step 3:** Add navigation freshness E2E: after onboarding, delete the `soul/me` row from IndexedDB while localStorage `onboarding` remains `done`; navigate inside the app to `/library`; assert route guard redirects to `/welcome` (fresh verification on navigation) and the stale flag is reset.
- [x] **Step 4:** Run `npm run test:e2e` locally; fix selectors/timing/mocks until both pass reliably.
- [x] **Step 5:** Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run check:readme`.

### Task 5: Restore CI workflow

**Files:**
- Create `.github/workflows/ci.yml` from `preserve/ci-workflow` updated with Node 22, `npm ci`, typecheck, lint, unit tests, build, readme check, and Playwright Chromium E2E (`npx playwright install --with-deps chromium` + `npm run test:e2e`).

- [x] **Step 1:** Add `.github/workflows/ci.yml` on a separate commit after app fixes so app commits can be pushed if workflow scope is missing. Commit `34f6f66` on local branch `ci/e2e-workflow` (based on pushed `main` `b14ea36`); workflow runs Node 22 `npm ci`, typecheck, lint, unit tests, build, README check, `npx playwright install --with-deps chromium` and `npm run test:e2e`.
- [x] **Step 2:** Run equivalent CI commands locally: typecheck, unit tests (58/58), lint (exit 0; existing warnings only), build, README check, and E2E (1 passed) all succeeded.
- [x] **Step 3:** Attempted `git push origin HEAD:main`; GitHub rejected it: `refusing to allow an OAuth App to create or update workflow '.github/workflows/ci.yml' without 'workflow' scope`. The CI commit is preserved locally on `ci/e2e-workflow`; to publish it run `gh auth refresh -h github.com -s workflow` and push/cherry-pick `34f6f66` to `main`.

### Task 6: Docs, commit, push, deploy, verify

- [x] Update docs/plans security audit status honestly (CI local/blocked note; E2E added and verified).
- [x] Commit app/copy/docs/E2E changes (`b14ea36`), push to `origin/main`, deploy production with `npx --yes vercel@latest deploy --prod --yes`.
- [x] Verify live `/`, `/login` copy/headers and deployment URL: deployment `dpl_Fupj31ek7ptjaHQCtVJVRZzcCmUY` (`https://niniexambuddy-bf82d0gta-gautamvhavles-projects.vercel.app`) aliased to `https://niniexambuddy.vercel.app`; `/` and `/login` returned 200 with CSP/security headers, `/api/health` returned `{"ok":true,"version":"0.1.0"}`, and headless Chromium confirmed the new login note is visible with zero signup links/buttons and zero page errors.

## Result

- **Tests:** `npm run typecheck`, `npm test` (58/58, 16 suites), `npm run lint` (exit 0; pre-existing warnings only), `npm run build`, `npm run check:readme`, `npm run test:e2e` (1 browser flow passed) all green locally.
- **Production:** pushed `b14ea36` to `origin/main` and deployed `https://niniexambuddy.vercel.app`.
- **External blockers:** (1) Auth0 tenant signup policy remains external — hosted signup stays enabled on the tenant and no Auth0 Management API credentials exist in the repo; app code never sends `screen_hint: 'signup'` and docs/tests lock that invariant. (2) GitHub token lacks `workflow` scope, so `.github/workflows/ci.yml` commit `34f6f66` remains only on local branch `ci/e2e-workflow`; run `gh auth refresh -h github.com -s workflow` and push/cherry-pick it to enable CI. (3) E2E mocks the Auth0 hosted boundary deterministically because real authenticated Auth0 test credentials are not available.
