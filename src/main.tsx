import '@fontsource/bagel-fat-one'
import '@fontsource/kalam/400.css'
import '@fontsource/kalam/700.css'
import '@fontsource-variable/figtree'
import '@fontsource-variable/jetbrains-mono'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AppProviders } from '@/app/providers'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
)
