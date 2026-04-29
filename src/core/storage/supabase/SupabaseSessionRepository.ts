import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import type { ISessionRepository } from '../interfaces.js'
import type { ISessionStore, SessionEntry, ContentBlock } from '../../session.js'
import { getActiveEntries } from '../../compaction.js'
import type { Database } from '../../../types/supabase.js'

type SupabaseClient = ReturnType<typeof createClient<Database>>

// ==================== Supabase-backed ISessionStore ====================

class SupabaseSessionStore implements ISessionStore {
  constructor(
    private readonly client: SupabaseClient,
    readonly id: string,
    private readonly userId: string,
  ) {}

  async appendUser(
    content: string | ContentBlock[],
    provider?: SessionEntry['provider'],
  ): Promise<SessionEntry> {
    const entry: SessionEntry = {
      type: 'user',
      message: { role: 'user', content },
      uuid: randomUUID(),
      parentUuid: null,
      sessionId: this.id,
      timestamp: new Date().toISOString(),
      provider,
    }
    await this._append(entry)
    return entry
  }

  async appendAssistant(
    content: string | ContentBlock[],
    provider?: SessionEntry['provider'],
    metadata?: Record<string, unknown>,
  ): Promise<SessionEntry> {
    const entry: SessionEntry = {
      type: 'assistant',
      message: { role: 'assistant', content },
      uuid: randomUUID(),
      parentUuid: null,
      sessionId: this.id,
      timestamp: new Date().toISOString(),
      provider,
      metadata,
    }
    await this._append(entry)
    return entry
  }

  async appendRaw(entry: SessionEntry): Promise<void> {
    await this._append(entry)
  }

  async readAll(): Promise<SessionEntry[]> {
    const { data } = await this.client
      .from('sessions')
      .select('entries')
      .eq('user_id', this.userId)
      .eq('id', this.id)
      .maybeSingle()
    const row = data as { entries?: unknown[] } | null
    return (row?.entries ?? []) as SessionEntry[]
  }

  async readActive(): Promise<SessionEntry[]> {
    const all = await this.readAll()
    return getActiveEntries(all)
  }

  async restore(): Promise<void> {
    // No-op for Supabase ג€” data is always live in the DB.
  }

  async exists(): Promise<boolean> {
    const { data } = await this.client
      .from('sessions')
      .select('id')
      .eq('user_id', this.userId)
      .eq('id', this.id)
      .maybeSingle()
    return data != null
  }

  private async _append(entry: SessionEntry): Promise<void> {
    // Use a Postgres function or client-side read-modify-write.
    // For Phase 2, client-side is safe because sessions are single-writer per user.
    const current = await this.readAll()
    current.push(entry)

    await this.client.from('sessions').upsert(
      {
        id: this.id,
        user_id: this.userId,
        entries: current as unknown[],
        updated_at: new Date().toISOString(),
      } as Database['public']['Tables']['sessions']['Insert'],
      { onConflict: 'user_id,id' },
    )
  }
}

// ==================== Repository ====================

export class SupabaseSessionRepository implements ISessionRepository {
  private cache = new Map<string, ISessionStore>()

  constructor(private readonly client: SupabaseClient) {}

  get(userId: string, sessionId: string): ISessionStore {
    const key = `${userId}::${sessionId}`
    if (!this.cache.has(key)) {
      this.cache.set(key, new SupabaseSessionStore(this.client, sessionId, userId))
    }
    return this.cache.get(key)!
  }

  async exists(userId: string, sessionId: string): Promise<boolean> {
    return this.get(userId, sessionId).exists()
  }

  async list(userId: string): Promise<string[]> {
    const { data } = await this.client
      .from('sessions')
      .select('id')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
    const rows = data as Array<{ id: string }> | null
    return (rows ?? []).map((r) => r.id)
  }
}

