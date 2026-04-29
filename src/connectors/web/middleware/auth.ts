/**
 * JWT authentication middleware for Hono.
 *
 * File mode (STORAGE_BACKEND=file): auth is bypassed entirely ג€” the server
 * runs single-user on localhost just as before.
 *
 * Supabase mode (STORAGE_BACKEND=supabase): every /api/* request must carry a
 * valid Supabase-issued JWT in `Authorization: Bearer <token>`. The JWT is
 * verified locally (no round-trip) using SUPABASE_JWT_SECRET.
 *
 * User role is NOT embedded in the JWT (would go stale on plan upgrade).
 * Instead it is read from the `billing.plan` column on the first request of a
 * session and cached in memory for 5 minutes per userId.
 */

import { createMiddleware } from 'hono/factory'
import jwt from 'jsonwebtoken'
import { createClient } from '@supabase/supabase-js'
import { env } from '../../../core/env.js'
import type { Database } from '../../../types/supabase.js'

// ==================== Types ====================

export type UserRole = 'free' | 'pro' | 'enterprise' | 'admin'

export interface AuthContext {
  userId: string
  email: string
  role: UserRole
}

declare module 'hono' {
  interface ContextVariableMap {
    auth: AuthContext
  }
}

// ==================== Role cache ====================
// Avoids a Supabase round-trip on every request.
// Key: userId, Value: { role, expiresAt }

interface CachedRole {
  role: UserRole
  expiresAt: number
}

const roleCache = new Map<string, CachedRole>()
const ROLE_CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes

// Lazy Supabase admin client ג€” only created when needed.
let _adminClient: ReturnType<typeof createClient<Database>> | null = null
function getAdminClient() {
  if (!_adminClient) {
    _adminClient = createClient<Database>(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!)
  }
  return _adminClient
}

async function getRoleForUser(userId: string): Promise<UserRole> {
  const cached = roleCache.get(userId)
  if (cached && Date.now() < cached.expiresAt) return cached.role

  try {
    const { data } = await getAdminClient()
      .from('billing')
      .select('plan')
      .eq('user_id', userId)
      .maybeSingle()

    const row = data as { plan?: string } | null
    const role: UserRole = (row?.plan as UserRole | undefined) ?? 'free'
    roleCache.set(userId, { role, expiresAt: Date.now() + ROLE_CACHE_TTL_MS })
    return role
  } catch {
    // Billing table may not exist yet during Phase 1 ג€” default to free.
    roleCache.set(userId, { role: 'free', expiresAt: Date.now() + ROLE_CACHE_TTL_MS })
    return 'free'
  }
}

/** Invalidate the cached role for a user (call after plan changes). */
export function invalidateRoleCache(userId: string): void {
  roleCache.delete(userId)
}

// ==================== Middleware ====================

// Paths that bypass JWT auth (they have their own auth or are intentionally public).
const AUTH_BYPASS_PATHS = new Set([
  '/api/events/ingest', // uses webhook bearer token auth
])

/**
 * In supabase mode: verifies the JWT and populates c.get('auth').
 * In file mode: sets a synthetic auth context so route handlers work
 * uniformly without needing to null-check.
 */
export const requireAuth = createMiddleware(async (c, next) => {
  // Routes with their own auth scheme bypass JWT verification.
  if (AUTH_BYPASS_PATHS.has(c.req.path)) {
    c.set('auth', { userId: 'system', email: '', role: 'admin' })
    await next()
    return
  }

  if (env.STORAGE_BACKEND === 'file') {
    // Dev / self-hosted: single-user, no auth required.
    c.set('auth', { userId: 'local', email: 'local@localhost', role: 'admin' })
    await next()
    return
  }

  const authHeader = c.req.header('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized', message: 'Missing Bearer token' }, 401)
  }

  const token = authHeader.slice(7)

  let decoded: jwt.JwtPayload
  try {
    decoded = jwt.verify(token, env.SUPABASE_JWT_SECRET!) as jwt.JwtPayload
  } catch (err) {
    const message = err instanceof jwt.TokenExpiredError ? 'Token expired' : 'Invalid token'
    return c.json({ error: 'Unauthorized', message }, 401)
  }

  const userId = decoded.sub
  const email = decoded.email as string | undefined

  if (!userId) {
    return c.json({ error: 'Unauthorized', message: 'Token missing sub claim' }, 401)
  }

  const role = await getRoleForUser(userId)

  c.set('auth', { userId, email: email ?? '', role })
  await next()
})

