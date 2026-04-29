import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../types/supabase.js'
import { env } from '../../core/env.js'
import { exportCounters, restoreCounters } from '../../connectors/web/middleware/rate-limit.js'

function getSupabase() {
  return createClient<Database>(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!)
}

/** Flush in-memory counters to Supabase billing table. Called every 5 minutes. */
export async function syncCountersToSupabase(): Promise<void> {
  if (env.STORAGE_BACKEND !== 'supabase') return
  const counters = exportCounters()
  if (counters.length === 0) return
  const supabase = getSupabase()
  for (const { userId, count } of counters) {
    await supabase.from('billing')
      .update({ messages_used_today: count, messages_reset_at: new Date().toISOString() })
      .eq('user_id', userId)
  }
}

/** Load persisted counters from Supabase on startup. */
export async function loadCountersFromSupabase(): Promise<void> {
  if (env.STORAGE_BACKEND !== 'supabase') return
  const supabase = getSupabase()
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const { data } = await supabase
    .from('billing')
    .select('user_id, messages_used_today, messages_reset_at')
    .gte('messages_reset_at', today.toISOString())
  if (!data) return
  restoreCounters(data.map(r => ({ userId: r.user_id, count: r.messages_used_today ?? 0 })))
}

