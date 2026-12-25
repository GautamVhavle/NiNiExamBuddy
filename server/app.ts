import { Hono } from 'hono'
import { toErrorResponse, toNotFoundResponse } from './http/errors.ts'
import { replyWith } from './http/route-kit.ts'
import { isAllowedOrigin } from './http/origins.ts'
import { chat } from './routes/chat.ts'
import { health } from './routes/health.ts'
import { quiz } from './routes/quiz.ts'
import { studio } from './routes/studio.ts'
import { voice } from './routes/voice.ts'

export const app = new Hono().basePath('/api')

app.use('*', async (c, next) => {
  // API responses are private/no-store by default: they contain user prompts,
  // generated study material, audio and token-scoped rate-limit headers.
  c.header('Cache-Control', 'no-store')
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'no-referrer')
  c.header('Vary', 'Origin')

  const origin = c.req.header('origin')
  if (origin && isAllowedOrigin(origin)) {
    c.header('Access-Control-Allow-Origin', origin)
    c.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    c.header('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept')
    c.header('Access-Control-Expose-Headers', 'Retry-After, RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset')
    c.header('Access-Control-Max-Age', '600')
  }
  if (c.req.method === 'OPTIONS') return c.body(null, 204)
  await next()
})

app.route('/', health)
app.route('/chat', chat)
app.route('/quiz', quiz)
app.route('/studio', studio)
app.route('/voice', voice)

app.notFound((c) => replyWith(c, toNotFoundResponse()))
app.onError((err, c) => replyWith(c, toErrorResponse(err)))
