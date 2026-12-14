import { Hono } from 'hono'
import { toErrorResponse, toNotFoundResponse } from './http/errors.ts'
import { chat } from './routes/chat.ts'
import { health } from './routes/health.ts'

export const app = new Hono().basePath('/api')

app.route('/', health)
app.route('/chat', chat)

app.notFound(() => toNotFoundResponse())
app.onError((err) => toErrorResponse(err))
