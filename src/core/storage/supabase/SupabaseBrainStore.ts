import { createClient } from '@supabase/supabase-js'
import type { IBrainStore } from '../interfaces.js'
import type { BrainExportState } from '../../../domain/brain/types.js'
import type { Database } from '../../../types/supabase.js'

const DEFAULT_PERSONA_PATH = 'default/persona.default.md'
const DEFAULT_HEARTBEAT_PATH = 'default/heartbeat.default.md'

type SupabaseClient = ReturnType<typeof createClient<Database>>

export class SupabaseBrainStore implements IBrainStore {
  constructor(private readonly client: SupabaseClient) {}

  async loadExport(userId: string): Promise<BrainExportState | null> {
    const { data } = await this.client
      .from('brain_states')
      .select('brain_export')
      .eq('user_id', userId)
      .maybeSingle()
    const row = data as { brain_export?: unknown } | null
    if (!row?.brain_export) return null
    return row.brain_export as BrainExportState
  }

  async saveExport(userId: string, state: BrainExportState): Promise<void> {
    await this.client.from('brain_states').upsert(
      {
        user_id: userId,
        brain_export: state as unknown,
        frontal_lobe: state.state.frontalLobe,
        updated_at: new Date().toISOString(),
      } as Database['public']['Tables']['brain_states']['Insert'],
      { onConflict: 'user_id' },
    )
  }

  async loadPersona(userId: string): Promise<string> {
    const { data } = await this.client
      .from('brain_states')
      .select('persona')
      .eq('user_id', userId)
      .maybeSingle()
    const row = data as { persona?: string } | null
    if (row?.persona) return row.persona

    // Fall back to default persona file on first load.
    try {
      const { readFile } = await import('node:fs/promises')
      return await readFile(DEFAULT_PERSONA_PATH, 'utf-8')
    } catch {
      return ''
    }
  }

  async savePersona(userId: string, content: string): Promise<void> {
    await this.client.from('brain_states').upsert(
      { user_id: userId, persona: content, updated_at: new Date().toISOString() } as Database['public']['Tables']['brain_states']['Insert'],
      { onConflict: 'user_id' },
    )
  }

  async loadHeartbeatInstructions(userId: string): Promise<string> {
    const { data } = await this.client
      .from('brain_states')
      .select('heartbeat_instructions')
      .eq('user_id', userId)
      .maybeSingle()
    const row = data as { heartbeat_instructions?: string } | null
    if (row?.heartbeat_instructions) return row.heartbeat_instructions

    try {
      const { readFile } = await import('node:fs/promises')
      return await readFile(DEFAULT_HEARTBEAT_PATH, 'utf-8')
    } catch {
      return ''
    }
  }

  async saveHeartbeatInstructions(userId: string, content: string): Promise<void> {
    await this.client.from('brain_states').upsert(
      { user_id: userId, heartbeat_instructions: content, updated_at: new Date().toISOString() } as Database['public']['Tables']['brain_states']['Insert'],
      { onConflict: 'user_id' },
    )
  }
}

