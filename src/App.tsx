import { useEffect, useState } from 'react'

type HelloResponse = {
  message: string
  timestamp: string
}

function App() {
  const [apiMessage, setApiMessage] = useState('Loading API…')

  useEffect(() => {
    let cancelled = false

    fetch('/api/hello')
      .then((res) => {
        if (!res.ok) throw new Error(`API responded with ${res.status}`)
        return res.json() as Promise<HelloResponse>
      })
      .then((data) => {
        if (!cancelled) setApiMessage(data.message)
      })
      .catch(() => {
        if (!cancelled) {
          setApiMessage('API unavailable locally — run `vercel dev` to test functions')
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 text-white">
      <h1 className="text-center text-5xl font-bold tracking-tight">
        Hello, World! <span className="text-indigo-400">NiNiExamBuddy</span>
      </h1>
      <p className="mt-4 text-lg text-slate-400">
        React + Vite + TypeScript + Tailwind CSS
      </p>
      <p className="mt-8 rounded-full border border-slate-700 bg-slate-900 px-5 py-2 text-sm text-slate-300">
        {apiMessage}
      </p>
    </main>
  )
}

export default App
