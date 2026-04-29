/**
 * Auth routes ג€” thin wrappers around Supabase Auth.
 *
 * In file mode these routes return 501 (not implemented) because Supabase is
 * not configured. The UI hides the login/signup pages entirely in file mode.
 *
 * All token handling (JWT issuance, refresh) is done by Supabase.
 * The server receives access + refresh tokens and forwards them to the client.
 */

import { Hono } from 'hono'
import { createClient } from '@supabase/supabase-js'
import { env } from '../../../core/env.js'
import type { Database } from '../../../types/supabase.js'

// ==================== Supabase client (lazy) ====================

let _client: ReturnType<typeof createClient<Database>> | null = null
function getClient() {
  if (!_client) {
    _client = createClient<Database>(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!)
  }
  return _client
}

function notAvailable(c: { json: (v: unknown, s: number) => Response }) {
  return c.json({ error: 'Auth is only available in Supabase mode (STORAGE_BACKEND=supabase)' }, 501)
}

// ==================== Router ====================

export function createAuthRoutes() {
  const app = new Hono()

  // POST /api/auth/signup ג€” register with email + password
  app.post('/signup', async (c) => {
    if (env.STORAGE_BACKEND === 'file') return notAvailable(c)
    const { email, password, name, referralCode } = await c.req.json<{
      email: string
      password: string
      name?: string
      referralCode?: string
    }>()

    const { data, error } = await getClient().auth.signUp({ email, password })
    if (error) return c.json({ error: error.message }, 400)

    // Update the public.users profile with an optional name if provided.
    if (data.user && name) {
      await getClient().from('users').update({ name } as Database['public']['Tables']['users']['Update']).eq('id', data.user.id)
    }

    // Record referral if a referral code was provided.
    if (data.user && referralCode && env.STORAGE_BACKEND === 'supabase') {
      const supabase = getClient()
      const { data: referrer } = await supabase
        .from('users')
        .select('id')
        .like('id', `${referralCode}%`)
        .limit(1)
        .single()
      if (referrer) {
        await supabase.from('referrals').insert({ referrer_id: referrer.id, referred_id: data.user.id })
      }
    }

    return c.json({
      user: data.user ? { id: data.user.id, email: data.user.email } : null,
      session: data.session
        ? { accessToken: data.session.access_token, refreshToken: data.session.refresh_token }
        : null,
    })
  })

  // POST /api/auth/signin ג€” sign in with email + password
  app.post('/signin', async (c) => {
    if (env.STORAGE_BACKEND === 'file') return notAvailable(c)
    const { email, password } = await c.req.json<{ email: string; password: string }>()

    const { data, error } = await getClient().auth.signInWithPassword({ email, password })
    if (error) return c.json({ error: error.message }, 400)

    return c.json({
      user: { id: data.user.id, email: data.user.email },
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
    })
  })

  // POST /api/auth/magic-link ג€” send passwordless email
  app.post('/magic-link', async (c) => {
    if (env.STORAGE_BACKEND === 'file') return notAvailable(c)
    const { email } = await c.req.json<{ email: string }>()

    const { error } = await getClient().auth.signInWithOtp({ email })
    if (error) return c.json({ error: error.message }, 400)

    return c.json({ ok: true, message: 'Magic link sent' })
  })

  // POST /api/auth/refresh ג€” exchange refresh token for new access token
  app.post('/refresh', async (c) => {
    if (env.STORAGE_BACKEND === 'file') return notAvailable(c)
    const { refreshToken } = await c.req.json<{ refreshToken: string }>()

    const { data, error } = await getClient().auth.refreshSession({ refresh_token: refreshToken })
    if (error) return c.json({ error: error.message }, 401)

    return c.json({
      accessToken: data.session!.access_token,
      refreshToken: data.session!.refresh_token,
      expiresAt: data.session!.expires_at,
    })
  })

  // POST /api/auth/signout ג€” invalidate session server-side
  app.post('/signout', async (c) => {
    if (env.STORAGE_BACKEND === 'file') return c.json({ ok: true })
    const authHeader = c.req.header('Authorization')
    const token = authHeader?.replace('Bearer ', '') ?? ''

    const client = createClient<Database>(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    })
    await client.auth.signOut()
    return c.json({ ok: true })
  })

  // GET /api/auth/me ג€” return current user profile
  app.get('/me', async (c) => {
    if (env.STORAGE_BACKEND === 'file') {
      return c.json({
        id: 'local',
        email: 'local@localhost',
        role: 'admin',
        onboardingCompleted: true,
        hasPersonalKey: false,
      })
    }

    const auth = c.get('auth')
    const { data: rawProfile } = await getClient()
      .from('users')
      .select('name, timezone, preferred_currency, trading_experience, onboarding_completed_at')
      .eq('id', auth.userId)
      .maybeSingle()

    type ProfileRow = Pick<
      Database['public']['Tables']['users']['Row'],
      'name' | 'timezone' | 'preferred_currency' | 'trading_experience' | 'onboarding_completed_at'
    >
    const profile = rawProfile as ProfileRow | null

    return c.json({
      id: auth.userId,
      email: auth.email,
      role: auth.role,
      name: profile?.name ?? null,
      timezone: profile?.timezone ?? 'UTC',
      preferredCurrency: profile?.preferred_currency ?? 'USD',
      tradingExperience: profile?.trading_experience ?? 'beginner',
      onboardingCompleted: profile?.onboarding_completed_at != null,
      hasPersonalKey: false, // Vault check added in Phase 2
    })
  })

  // PUT /api/auth/profile ג€” update user profile fields
  app.put('/profile', async (c) => {
    if (env.STORAGE_BACKEND === 'file') return c.json({ ok: true })

    const auth = c.get('auth')
    const body = await c.req.json<{
      name?: string
      timezone?: string
      preferredCurrency?: string
      tradingExperience?: string
      onboardingCompleted?: boolean
    }>()

    const update: Record<string, unknown> = {}
    if (body.name !== undefined) update.name = body.name
    if (body.timezone !== undefined) update.timezone = body.timezone
    if (body.preferredCurrency !== undefined) update.preferred_currency = body.preferredCurrency
    if (body.tradingExperience !== undefined) update.trading_experience = body.tradingExperience
    if (body.onboardingCompleted) update.onboarding_completed_at = new Date().toISOString()

    const { error } = await getClient().from('users').update(update as Database['public']['Tables']['users']['Update']).eq('id', auth.userId)
    if (error) return c.json({ error: error.message }, 400)

    return c.json({ ok: true })
  })

  return app
}

