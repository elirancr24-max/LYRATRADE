/**
 * FCM push token registration routes.
 *
 * POST /api/notifications/register   — save / refresh a device token
 * DELETE /api/notifications/register — remove a device token
 *
 * In file mode these routes return 501 — push notifications require Supabase
 * and a Firebase project.
 */

import { Hono } from 'hono'
import { pushService } from '../../../domain/notifications/PushService.js'
import { env } from '../../../core/env.js'

export function createNotificationsRoutes() {
  const app = new Hono()

  /** POST /register — register (or refresh) an FCM token for this device */
  app.post('/register', async (c) => {
    if (env.STORAGE_BACKEND !== 'supabase') {
      return c.json({ error: 'Push notifications require Supabase mode' }, 501)
    }

    const auth = c.get('auth')
    const body = await c.req.json<{ fcmToken: string; deviceId: string }>()

    if (!body.fcmToken || !body.deviceId) {
      return c.json({ error: 'fcmToken and deviceId are required' }, 400)
    }

    await pushService.registerToken(auth.userId, body.fcmToken, body.deviceId)
    return c.json({ ok: true })
  })

  /** DELETE /register — unregister an FCM token (permission revoked / sign-out) */
  app.delete('/register', async (c) => {
    if (env.STORAGE_BACKEND !== 'supabase') {
      return c.json({ error: 'Push notifications require Supabase mode' }, 501)
    }

    const auth = c.get('auth')
    const body = await c.req.json<{ deviceId: string }>()

    if (!body.deviceId) {
      return c.json({ error: 'deviceId is required' }, 400)
    }

    await pushService.unregisterToken(auth.userId, body.deviceId)
    return c.json({ ok: true })
  })

  return app
}
