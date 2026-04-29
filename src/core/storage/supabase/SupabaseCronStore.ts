import { createClient } from '@supabase/supabase-js'
import type { ICronStore } from '../interfaces.js'
import type { CronJob } from '../../../task/cron/engine.js'
import type { Database } from '../../../types/supabase.js'

type SupabaseClient = ReturnType<typeof createClient<Database>>

export class SupabaseCronStore implements ICronStore {
  constructor(private readonly client: SupabaseClient) {}

  async loadJobs(userId: string): Promise<CronJob[]> {
    const { data } = await this.client
      .from('cron_jobs')
      .select('definition')
      .eq('user_id', userId)
    const rows = data as Array<{ definition: unknown }> | null
    if (!rows?.length) return []
    return rows.map((r) => r.definition as CronJob)
  }

  async saveJobs(userId: string, jobs: CronJob[]): Promise<void> {
    // Delete existing jobs for this user, then insert the new set.
    // This is simpler and safer than diff-based upsert for job lists.
    await this.client.from('cron_jobs').delete().eq('user_id', userId)

    if (jobs.length === 0) return

    const rows = jobs.map((job) => ({
      id: job.id,
      user_id: userId,
      definition: job as unknown,
    })) as Database['public']['Tables']['cron_jobs']['Insert'][]

    const { error } = await this.client.from('cron_jobs').insert(rows)
    if (error) throw new Error(`SupabaseCronStore.saveJobs: ${error.message}`)
  }
}

