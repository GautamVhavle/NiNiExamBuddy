import { Hono } from 'hono'
import { toErrorResponse, toNotFoundResponse } from './http/errors.ts'
import { chat } from './routes/chat.ts'
import { health } from './routes/health.ts'
import { quiz } from './routes/quiz.ts'
import { studio } from './routes/studio.ts'

export const app = new Hono().basePath('/api')

app.route('/', health)
app.route('/chat', chat)
app.route('/quiz', quiz)
app.route('/studio', studio)

app.notFound(() => toNotFoundResponse())
app.onError((err) => toErrorResponse(err))
