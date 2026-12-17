// Hinglish is Roman script: load only the Latin subsets so the initial CSS
// doesn't ship ~90 unused Bagel Fat One @font-face blocks.
import '@fontsource/bagel-fat-one/latin.css'
import '@fontsource/kalam/latin-400.css'
import '@fontsource/kalam/latin-700.css'
import '@fontsource-variable/figtree'
import '@fontsource-variable/jetbrains-mono'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { z } from 'zod'
import './index.css'
import { installChunkReloadHandler } from '@/app/chunk-reload'
import { AppProviders } from '@/app/providers'
import { pendingNavigationPath } from '@/app/router'
import App from './App.tsx'

// The strict CSP in vercel.json blocks `new Function` (no 'unsafe-eval'). Zod's
// JIT validator probe reports a CSP violation even though it falls back safely,
// so use the runtime interpreter in the browser (server code keeps the JIT).
z.config({ jitless: true })
installChunkReloadHandler(pendingNavigationPath)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
)
