import { createClient } from '@supabase/supabase-js'
import type { IConfigStore } from '../interfaces.js'
import type { Config } from '../../config.js'
import { loadConfig, writeConfigSection, validSections } from '../../config.js'
import type { Database } from '../../../types/supabase.js'

type SupabaseClient = ReturnType<typeof createClient<Database>>

/**
 * Supabase config store.
 *
 * loadAll / loadSection ג€” merges platform-level file config with per-user
 *   overrides from the user_configs table. Per-user values win.
 *
 * writeSection ג€” writes to the user_configs table (not to disk).
 *
 * getPersonalApiKey / setPersonalApiKey ג€” uses Supabase Vault for
 *   AES-256-GCM encrypted storage of personal API keys.
 */
export class SupabaseConfigStore implements IConfigStore {
  constructor(private readonly client: SupabaseClient) {}

  async loadAll(userId?: string): Promise<Config> {
    // Start with the platform-level file config.
    const base = await loadConfig()
    if (!userId) return base

    // Fetch all per-user section overrides.
    const { data } = await this.client
      .from('user_configs')
      .select('section, data')
      .eq('user_id', userId)

    const rows = data as Array<{ section: string; data: unknown }> | null
    if (!rows?.length) return base

    // Shallow-merge user overrides on top of the platform config.
    const merged = { ...base }
    for (const row of rows) {
      const section = row.section as keyof Config
      if (section in merged) {
        ;(merged as Record<string, unknown>)[section] = row.data
      }
    }
    return merged
  }

  async loadSection<K extends keyof Config>(section: K, userId?: string): Promise<Config[K]> {
    if (userId) {
      const { data } = await this.client
        .from('user_configs')
        .select('data')
        .eq('user_id', userId)
        .eq('section', section)
        .maybeSingle()

      const row = data as { data?: unknown } | null
      if (row?.data !== undefined) return row.data as Config[K]
    }
    const config = await loadConfig()
    return config[section]
  }

  async writeSection<K extends keyof Config>(
    section: K,
    data: unknown,
    userId?: string,
  ): Promise<Config[K]> {
    if (!validSections.includes(section as never)) {
      throw new Error(`Unknown config section: ${section as string}`)
    }

    if (userId) {
      // Validate by writing through the file store (which runs Zod validation),
      // then persist the validated result to Supabase.
      const validated = await writeConfigSection(section as never, data)
      await this.client.from('user_configs').upsert(
        {
          user_id: userId,
          section: section as string,
          data: validated as unknown,
          updated_at: new Date().toISOString(),
        } as Database['public']['Tables']['user_configs']['Insert'],
        { onConflict: 'user_id,section' },
      )
      return validated as Config[K]
    }

    // No userId ג€” write to the shared platform file config.
    return writeConfigSection(section as never, data) as Promise<Config[K]>
  }

  async getPersonalApiKey(userId: string): Promise<string | null> {
    // Read from Supabase Vault (requires pg_net + pgsodium; service role only).
    // Falls back gracefully if Vault is not available.
    try {
      const { data } = await this.client.rpc('vault_get_secret' as never, {
        secret_name: `users/${userId}/personal-api-key`,
      } as never)
      return (data as string | null) ?? null
    } catch {
      return null
    }
  }

  async setPersonalApiKey(userId: string, key: string): Promise<void> {
    try {
      await this.client.rpc('vault_set_secret' as never, {
        secret_name: `users/${userId}/personal-api-key`,
        secret_value: key,
      } as never)
    } catch (err) {
      throw new Error(`Failed to store personal API key in Vault: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
}

