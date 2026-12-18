// Cloud Run / self-hosted Node entrypoint. Vercel keeps using api/index.ts.
import { serve } from '@hono/node-server'
import { app } from './app.ts'

const requestedPort = Number.parseInt(process.env.PORT ?? '8080', 10)
const port = Number.isInteger(requestedPort) && requestedPort > 0 ? requestedPort : 8080
const hostname = process.env.HOST?.trim() || '0.0.0.0'

const server = serve({ fetch: app.fetch, port, hostname }, (info) => {
  console.info(`[server] listening on http://${info.address}:${info.port}`)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
  })
}
