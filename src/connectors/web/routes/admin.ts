/**
 * Admin routes ג€” metrics, user management, role overrides.
 *
 * All routes require role === 'admin'. Returns 403 for any other role.
 *
 * GET  /api/admin/metrics          ג€” MRR, plan distribution, active users
 * GET  /api/admin/users            ג€” paginated user list
 * PUT  /api/admin/users/:id/role   ג€” override a user's plan/role
 *
 * In file mode: all routes return 503 (no Supabase).
 */

import { Hono } from 'hono'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../../types/supabase.js'
import { env } from '../../../core/env.js'
import { invalidateRoleCache } from '../middleware/auth.js'

function getSupabase() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Supabase not configured')
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
}

export function createAdminRoutes() {
  const app = new Hono()

  // Guard: admin only for all routes in this module.
  app.use('/*', async (c, next) => {
    if (env.STORAGE_BACKEND !== 'supabase') {
      return c.json({ error: 'Admin panel requires Supabase backend' }, 503)
    }
    const auth = c.get('auth')
    if (auth.role !== 'admin') {
      return c.json({ error: 'Forbidden' }, 403)
    }
    await next()
  })

  /** GET /metrics ג€” aggregate billing/usage stats */
  app.get('/metrics', async (c) => {
    const supabase = getSupabase()

    const { data: billing } = await supabase
      .from('billing')
      .select('plan, subscription_status')

    if (!billing) return c.json({ error: 'Failed to load billing data' }, 500)

    const planCounts: Record<string, number> = {}
    let activeSubscriptions = 0

    for (const row of billing) {
      planCounts[row.plan ?? 'free'] = (planCounts[row.plan ?? 'free'] ?? 0) + 1
      if (row.subscription_status === 'active' || row.subscription_status === 'trialing') {
        activeSubscriptions++
      }
    }

    const totalUsers = billing.length
    const freeUsers = planCounts['free'] ?? 0
    const proUsers = planCounts['pro'] ?? 0
    const enterpriseUsers = planCounts['enterprise'] ?? 0

    return c.json({
      totalUsers,
      freeUsers,
      proUsers,
      enterpriseUsers,
      activeSubscriptions,
      planCounts,
    })
  })

  /** GET /users?page=1&pageSize=50&plan=pro ג€” paginated user list */
  app.get('/users', async (c) => {
    const supabase = getSupabase()
    const page = Math.max(1, parseInt(c.req.query('page') ?? '1', 10))
    const pageSize = Math.min(100, Math.max(1, parseInt(c.req.query('pageSize') ?? '50', 10)))
    const planFilter = c.req.query('plan')

    let query = supabase
      .from('billing')
      .select('user_id, plan, subscription_status, trial_ends_at, messages_used_today, updated_at', { count: 'exact' })
      .order('updated_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1)

    if (planFilter) {
      query = query.eq('plan', planFilter as 'free' | 'pro' | 'enterprise')
    }

    const { data, count, error } = await query
    if (error) return c.json({ error: error.message }, 500)

    return c.json({ users: data ?? [], total: count ?? 0, page, pageSize })
  })

  /** PUT /users/:id/role ג€” override a user's plan */
  app.put('/users/:id/role', async (c) => {
    const supabase = getSupabase()
    const userId = c.req.param('id')
    const body = await c.req.json<{ plan: 'free' | 'pro' | 'enterprise' }>()

    if (!['free', 'pro', 'enterprise'].includes(body.plan)) {
      return c.json({ error: 'plan must be one of: free, pro, enterprise' }, 400)
    }

    const { error } = await supabase
      .from('billing')
      .update({ plan: body.plan, updated_at: new Date().toISOString() })
      .eq('user_id', userId)

    if (error) return c.json({ error: error.message }, 500)

    invalidateRoleCache(userId)

    return c.json({ ok: true, userId, plan: body.plan })
  })

  return app
}

