import { useEffect } from 'react'
import { initThemeRuntime } from '@/app/theme'

function App() {
  useEffect(() => initThemeRuntime(), [])

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <p className="font-hand text-lg text-muted-foreground">
        NiNiExamBuddy ban raha hai… thoda intezaar kar.
      </p>
    </main>
  )
}

export default App
