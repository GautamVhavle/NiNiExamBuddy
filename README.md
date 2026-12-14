# NiNiExamBuddy

React + Vite + TypeScript + Tailwind CSS, with Vercel Functions in TypeScript.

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
- `api/` — Vercel Functions (TypeScript). Each file becomes an endpoint, e.g. `api/hello.ts` → `/api/hello`.
- `vercel.json` — (optional) rewrites/headers/config

## Deploy

Pushes to `main` auto-deploy via the Vercel Git integration, or run `vercel --prod`.
