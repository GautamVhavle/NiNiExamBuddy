import { Analytics } from '@vercel/analytics/react'
import { RouterProvider } from 'react-router/dom'
import { router } from '@/app/router'

function App() {
  return (
    <>
      <RouterProvider router={router} />
      {import.meta.env.PROD ? <Analytics /> : null}
    </>
  )
}

export default App
