import { Hono } from 'hono'
import { toErrorResponse, toNotFoundResponse } from './http/errors.ts'
import { isAllowedOrigin } from './http/origins.ts'
import { chat } from './routes/chat.ts'
import { health } from './routes/health.ts'
import { quiz } from './routes/quiz.ts'
import { studio } from './routes/studio.ts'
import { voice } from './routes/voice.ts'

export const app = new Hono().basePath('/api')

app.use('*', async (c, next) => {
  const origin = c.req.header('origin')
  if (origin && isAllowedOrigin(origin)) {
    c.header('Access-Control-Allow-Origin', origin)
    c.header('Vary', 'Origin')
    c.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    c.header('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept')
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

app.notFound(() => toNotFoundResponse())
app.onError((err) => toErrorResponse(err))
