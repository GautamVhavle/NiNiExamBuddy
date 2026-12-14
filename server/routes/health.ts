import { Hono } from 'hono'
import { getAppVersion } from '../env.ts'

export const health = new Hono()

health.get('/health', (c) => c.json({ ok: true, version: getAppVersion() }))
