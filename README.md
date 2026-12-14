# NiNiExamBuddy

A chatbot platform built with React + Vite + TypeScript + Tailwind CSS, Vercel Functions, Hono, and LangChain.js.

## Setup

```bash
cp .env.example .env.local
# then open .env.local and fill in OPENCODE_API_KEY
```

`.env.local` is gitignored — never commit it or paste the key anywhere else. Only `OPENCODE_API_KEY` needs a real value locally; the other variables in `.env.example` already have safe defaults.

For production and preview deployments, add the key as a Vercel environment variable (run this yourself — agents never handle the raw key):

```bash
vercel env add OPENCODE_API_KEY
```

## Development

```bash
npm install
vercel dev        # Vite frontend + /api functions
# or
npm run dev       # frontend only (API calls will fail)
```

## Build & Checks

```bash
npm run typecheck
npm run lint
npm run build
```

## Project Structure

- `src/` — React frontend (TypeScript)
- `api/` — Vercel Functions (TypeScript). Each file becomes an endpoint, e.g. `api/hello.ts` → `/api/hello`. Keep shared server code in `server/`.
- `.mcp.json` — MCP servers for Copilot (Context7, LangChain docs & reference)

## GitHub Copilot setup

- `.github/copilot-instructions.md` — repo-wide context, stack, commands, architecture rules, and testing policy (tests deferred for now).
- `.github/instructions/` — file-scoped conventions: `frontend.instructions.md` (`src/`), `api.instructions.md` (`api/`, `server/`).
- `.github/skills/` — project Agent Skills (shadcn/ui, UI/UX & motion design, LangChain, Hono, Vercel, architecture & planning). `.agents/skills` is a symlink for cross-agent compatibility; `skills-lock.json` tracks sources.
  - Update: `npx skills update`
  - Restore: `npx skills install`
- `.mcp.json` — Context7 + official LangChain documentation MCP servers.

## Deploy

Pushes to `main` auto-deploy via the Vercel Git integration, or run `vercel --prod`.
