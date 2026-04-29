/**
 * Drip email cron job.
 *
 * Sends timed onboarding emails (day 1 / day 7 / day 13) to users who have
 * been registered for exactly that many days. Runs once per day via the
 * built-in cron system.
 *
 * In file mode (no Supabase) this is a no-op ג€” email drip requires the
 * billing table to know signup dates.
 *
 * Email addresses live in `auth.users` (Supabase Auth), not in the public
 * `users` table. We use the admin listUsers API to paginate through auth
 * users and filter by created_at date.
 */

import { createClient } from '@supabase/supabase-js'
import { env } from '../../core/env.js'
import { emailService } from './EmailService.js'
import type { Database } from '../../types/supabase.js'

function getSupabase() {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)
}

/**
 * Run the drip campaign for today.
 *
 * For each target day (1, 7, 13) uses the Supabase Auth admin API to find
 * users whose account was created in that day's UTC window, then sends the
 * appropriate drip email.
 *
 * Profile names are loaded from the public `users` table when available.
 *
 * This function is designed to be called by the cron engine once per day
 * (e.g. at 08:00 UTC).
 */
export async function runDripCron(): Promise<void> {
  if (env.STORAGE_BACKEND !== 'supabase') return

  const supabase = getSupabase()
  if (!supabase) return

  const targetDays: Array<1 | 7 | 13> = [1, 7, 13]

  for (const day of targetDays) {
    const windowStart = new Date()
    windowStart.setUTCDate(windowStart.getUTCDate() - day)
    windowStart.setUTCHours(0, 0, 0, 0)

    const windowEnd = new Date(windowStart)
    windowEnd.setUTCDate(windowEnd.getUTCDate() + 1)

    // Auth users ג€” paginate (up to 1000 per page should cover most cases)
    const { data: authData, error: authError } = await supabase.auth.admin.listUsers({
      perPage: 1000,
    })

    if (authError) {
      console.error(`[drip-cron] Failed to list auth users for day ${day}:`, authError.message)
      continue
    }

    const targetUsers = (authData?.users ?? []).filter((u) => {
      if (!u.created_at) return false
      const t = new Date(u.created_at).getTime()
      return t >= windowStart.getTime() && t < windowEnd.getTime()
    })

    if (targetUsers.length === 0) continue

    // Bulk-fetch display names from public.users
    const ids = targetUsers.map((u) => u.id)
    const { data: profiles } = await supabase
      .from('users')
      .select('id, name')
      .in('id', ids)

    const nameMap = new Map<string, string | null>(
      (profiles ?? []).map((p) => [p.id, p.name]),
    )

    for (const authUser of targetUsers) {
      const email = authUser.email
      if (!email) continue
      const name = nameMap.get(authUser.id) ?? null
      try {
        await emailService.sendDrip(email, name, day)
      } catch (err) {
        console.error(`[drip-cron] Failed to send day-${day} email to ${email}:`, err)
      }
    }
  }
}

