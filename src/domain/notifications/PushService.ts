/**
 * FCM push notification service (server-side).
 *
 * Stores FCM device tokens in the `push_tokens` Supabase table and sends
 * push messages via the Firebase Admin SDK.
 *
 * In file mode (no Supabase / no Firebase credentials) all operations are
 * no-ops ג€” the class is safe to instantiate unconditionally.
 */

import { createClient } from '@supabase/supabase-js'
import { env } from '../../core/env.js'
import type { Database } from '../../types/supabase.js'

// Lazy Firebase Admin init ג€” avoids the import overhead when not configured.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _messaging: any = null

async function getMessaging(): Promise<unknown | null> {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) return null
  if (_messaging) return _messaging

  try {
    // Dynamic import ג€” firebase-admin is an optional peer dep.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = await import('firebase-admin' as any)
    if (admin.apps.length === 0) {
      const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as object
      admin.initializeApp({ credential: admin.credential.cert(serviceAccount) })
    }
    _messaging = admin.messaging()
  } catch (err) {
    console.warn('[PushService] firebase-admin unavailable:', err)
    return null
  }

  return _messaging
}

function getSupabase() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
}

export class PushService {
  /**
   * Register or refresh a device's FCM token.
   * One (userId, deviceId) pair = one row in push_tokens.
   */
  async registerToken(userId: string, fcmToken: string, deviceId: string): Promise<void> {
    const supabase = getSupabase()
    if (!supabase) return

    const { error } = await supabase
      .from('push_tokens')
      .upsert(
        { user_id: userId, fcm_token: fcmToken, device_id: deviceId },
        { onConflict: 'user_id,device_id' },
      )

    if (error) {
      console.error('[PushService] registerToken error:', error.message)
    }
  }

  /**
   * Remove a device's FCM token (user revoked permission or uninstalled).
   */
  async unregisterToken(userId: string, deviceId: string): Promise<void> {
    const supabase = getSupabase()
    if (!supabase) return

    const { error } = await supabase
      .from('push_tokens')
      .delete()
      .eq('user_id', userId)
      .eq('device_id', deviceId)

    if (error) {
      console.error('[PushService] unregisterToken error:', error.message)
    }
  }

  /**
   * Send a push notification to all devices registered for a user.
   * Silently removes stale tokens that Firebase rejects as invalid.
   */
  async sendToUser(
    userId: string,
    notification: { title: string; body: string },
  ): Promise<void> {
    const messaging = await getMessaging()
    if (!messaging) return

    const supabase = getSupabase()
    if (!supabase) return

    const { data: tokens } = await supabase
      .from('push_tokens')
      .select('fcm_token, device_id')
      .eq('user_id', userId)

    if (!tokens || tokens.length === 0) return

    const staleDeviceIds: string[] = []

    for (const { fcm_token: token, device_id: deviceId } of tokens) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (messaging as any).send({ token, notification })
      } catch (err: unknown) {
        // Firebase reports registration-not-found / invalid-registration for
        // tokens that are no longer valid.
        const code = (err as { code?: string })?.code ?? ''
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          staleDeviceIds.push(deviceId)
        } else {
          console.error('[PushService] send error:', err)
        }
      }
    }

    // Purge stale tokens
    if (staleDeviceIds.length > 0) {
      await supabase
        .from('push_tokens')
        .delete()
        .eq('user_id', userId)
        .in('device_id', staleDeviceIds)
    }
  }
}

export const pushService = new PushService()

