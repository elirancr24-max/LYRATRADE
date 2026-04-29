/**
 * Per-user message quota middleware.
 *
 * Applies only to POST /api/chat. Uses an in-memory sliding-window counter
 * keyed by userId. Counters reset at midnight UTC.
 *
 * In file mode: no-op (single-user dev, no billing).
 * In supabase mode: enforces tier quotas from the billing table.
 *
 * Response headers:
 *   X-Quota-Used:    messages sent today
 *   X-Quota-Limit:   daily limit for this tier
 *   X-Quota-Warning: "true" when >= 80% used (triggers upsell banner in UI)
 *
 * 429 response when limit reached: { error: 'quota_exceeded', upgradeUrl: '/billing' }
 */

import { createMiddleware } from 'hono/factory'
import { env } from '../../../core/env.js'
import type { UserRole } from './auth.js'

// ==================== Quotas ====================

export const DAILY_QUOTA: Record<UserRole, number> = {
  free: 50,
  pro: 1000,
  enterprise: 10000,
  admin: Infinity,
}

// ==================== Counter store ====================

interface Counter {
  count: number
  resetAt: number // epoch ms ג€” midnight UTC of current day
}

const counters = new Map<string, Counter>()

function midnightUtcMs(): number {
  const now = new Date()
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
}

function getCounter(userId: string): Counter {
  const now = Date.now()
  let counter = counters.get(userId)
  if (!counter || now >= counter.resetAt) {
    counter = { count: 0, resetAt: midnightUtcMs() }
    counters.set(userId, counter)
  }
  return counter
}

/** Read current usage without incrementing (for status endpoints). */
export function getUsage(userId: string, role?: UserRole): { used: number; limit: number; resetAt: number } {
  const counter = counters.get(userId)
  const limit = DAILY_QUOTA[role ?? 'free']
  return { used: counter?.count ?? 0, limit, resetAt: counter?.resetAt ?? midnightUtcMs() }
}

/** Increment a user's counter by 1 (called after a successful chat message). */
export function incrementUsage(userId: string): void {
  getCounter(userId).count++
}

/** Bulk-restore counters from Supabase on startup (Phase 2). */
export function restoreCounters(entries: Array<{ userId: string; count: number }>): void {
  const resetAt = midnightUtcMs()
  for (const { userId, count } of entries) {
    counters.set(userId, { count, resetAt })
  }
}

/** Export current counters for persistence sync (Phase 2). */
export function exportCounters(): Array<{ userId: string; count: number }> {
  return Array.from(counters.entries()).map(([userId, c]) => ({ userId, count: c.count }))
}

// ==================== Middleware ====================

export const rateLimitChat = createMiddleware(async (c, next) => {
  if (env.STORAGE_BACKEND === 'file') {
    await next()
    return
  }

  const auth = c.get('auth')
  const role = auth.role as UserRole
  const limit = DAILY_QUOTA[role] ?? DAILY_QUOTA.free
  const counter = getCounter(auth.userId)

  c.header('X-Quota-Used', String(counter.count))
  c.header('X-Quota-Limit', String(limit === Infinity ? 999999 : limit))

  if (limit !== Infinity && counter.count >= limit * 0.8) {
    c.header('X-Quota-Warning', 'true')
  }

  if (limit !== Infinity && counter.count >= limit) {
    return c.json(
      { error: 'quota_exceeded', upgradeUrl: '/billing', used: counter.count, limit },
      429,
    )
  }

  await next()

  // Increment after a successful response only (2xx).
  if (c.res.status >= 200 && c.res.status < 300) {
    counter.count++
  }
})

