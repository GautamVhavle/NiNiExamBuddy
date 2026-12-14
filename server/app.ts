import { Hono } from 'hono'
import { toErrorResponse, toNotFoundResponse } from './http/errors.ts'
import { health } from './routes/health.ts'

export const app = new Hono().basePath('/api')

app.route('/', health)

app.notFound(() => toNotFoundResponse())
app.onError((err) => toErrorResponse(err))
