/**
 * FCM push notification integration.
 *
 * All functions are no-ops when VITE_FIREBASE_API_KEY is not set, so this
 * module is safe to import unconditionally.
 *
 * Firebase is loaded lazily via dynamic import so it doesn't bloat the
 * critical path. Types are annotated inline to avoid requiring firebase
 * package types at compile time (firebase is a peer/runtime dependency).
 */

// ==================== Guards ====================

function isConfigured(): boolean {
  return Boolean(import.meta.env.VITE_FIREBASE_API_KEY)
}

// ==================== Internal state ====================

let _appInitialised = false
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _messaging: any = null

// ==================== Init ====================

/**
 * Initialize Firebase once. Safe to call multiple times — uses getApps() guard.
 * Returns the messaging instance, or null if Firebase is not configured.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getOrInitMessaging(): Promise<any> {
  if (!isConfigured()) return null
  if (_messaging) return _messaging

  // Dynamic import — keeps firebase out of the main chunk.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const firebaseApp = await import('firebase/app' as any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const firebaseMsg = await import('firebase/messaging' as any)

  if (!_appInitialised) {
    const apps: unknown[] = firebaseApp.getApps()
    if (apps.length === 0) {
      firebaseApp.initializeApp({
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
      })
    }
    _appInitialised = true
  }

  _messaging = firebaseMsg.getMessaging()
  return _messaging
}

/**
 * Initialize Firebase. Exposed for early-boot call in main.tsx.
 * No-op if keys are absent.
 */
export async function initFirebase(): Promise<void> {
  if (!isConfigured()) return
  await getOrInitMessaging()
}

// ==================== Push permission ====================

/**
 * Request notification permission, obtain the FCM token, and register it
 * with the backend. Errors are swallowed — push is best-effort.
 */
export async function requestPushPermission(accessToken: string): Promise<void> {
  if (!isConfigured()) return
  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return

    const messaging = await getOrInitMessaging()
    if (!messaging) return

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { getToken } = await import('firebase/messaging' as any)
    const token: string = await getToken(messaging, {
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY ?? '',
    })
    if (!token) return

    const deviceId = btoa(navigator.userAgent).slice(0, 32)
    await fetch('/api/notifications/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ fcmToken: token, deviceId }),
    })
  } catch {
    // Best-effort — swallow all errors
  }
}

// ==================== Foreground message handler ====================

/**
 * Register an onMessage handler so that FCM messages received while the app
 * is in the foreground still surface as native Notifications.
 * No-op if Firebase is not configured or notifications are not granted.
 */
export function setupFcmMessageHandler(): void {
  if (!isConfigured()) return

  void (async () => {
    try {
      const messaging = await getOrInitMessaging()
      if (!messaging) return

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { onMessage } = await import('firebase/messaging' as any)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      onMessage(messaging, (payload: any) => {
        if (Notification.permission !== 'granted') return
        new Notification(payload.notification?.title ?? 'LyraTrade', {
          body: payload.notification?.body,
        })
      })
    } catch {
      // Best-effort
    }
  })()
}
