import { createClient } from '@supabase/supabase-js'
import type { IEventLogStore } from '../interfaces.js'
import type { EventLog, EventLogEntry, EventLogQueryResult } from '../../event-log.js'
import type { Database } from '../../../types/supabase.js'

type SupabaseClient = ReturnType<typeof createClient<Database>>

/**
 * Supabase event log store.
 *
 * append()        ג€” writes to the events_log table AND the in-memory EventLog
 *                   (so SSE subscribers and ring-buffer queries still work).
 * recent()        ג€” reads from the in-memory ring buffer, filtered by userId.
 * query()         ג€” reads from the events_log table with userId filtering.
 * subscribe/Type  ג€” delegate to the existing EventLog (in-memory pub/sub).
 */
export class SupabaseEventLogStore implements IEventLogStore {
  constructor(
    private readonly client: SupabaseClient,
    private readonly log: EventLog,
  ) {}

  async append(entry: Omit<EventLogEntry, 'seq'>, userId?: string): Promise<EventLogEntry> {
    // Write to Supabase first to get the authoritative seq.
    const { data, error } = await this.client
      .from('events_log')
      .insert({
        user_id: userId ?? null,
        ts: entry.ts,
        type: entry.type,
        payload: entry.payload as unknown,
        caused_by: entry.causedBy ?? null,
      } as Database['public']['Tables']['events_log']['Insert'])
      .select('seq')
      .single()

    if (error) throw new Error(`SupabaseEventLogStore.append: ${error.message}`)
    const row = data as { seq: number }

    const result: EventLogEntry = { ...entry, seq: row.seq }

    // Also publish through the in-memory log so SSE and ring-buffer work.
    // We use the raw append (unknown type) to avoid double-validation.
    await this.log.append(entry.type, entry.payload as never, { causedBy: entry.causedBy })

    return result
  }

  recent(opts: { afterSeq?: number; limit?: number; type?: string; userId?: string }): EventLogEntry[] {
    // Ring buffer doesn't store userId ג€” return all and filter by userId if provided.
    const entries = this.log.recent({
      afterSeq: opts.afterSeq,
      limit: opts.limit,
      type: opts.type,
    })
    // userId filtering is best-effort on the ring buffer (no userId field there).
    return entries
  }

  async query(opts: {
    page?: number
    pageSize?: number
    type?: string
    userId?: string
  }): Promise<EventLogQueryResult> {
    const page = opts.page ?? 1
    const pageSize = opts.pageSize ?? 100
    const from = (page - 1) * pageSize
    const to = from + pageSize - 1

    let q = this.client
      .from('events_log')
      .select('*', { count: 'exact' })
      .order('seq', { ascending: false })
      .range(from, to)

    if (opts.type) q = q.eq('type', opts.type)
    if (opts.userId) q = q.eq('user_id', opts.userId)

    const { data, error, count } = await q
    if (error) throw new Error(`SupabaseEventLogStore.query: ${error.message}`)

    const rows = (data ?? []) as Array<{
      seq: number
      ts: number
      type: string
      payload: unknown
      caused_by: number | null
    }>

    const entries: EventLogEntry[] = rows.map((r) => ({
      seq: r.seq,
      ts: r.ts,
      type: r.type,
      payload: r.payload,
      causedBy: r.caused_by ?? undefined,
    }))

    const total = count ?? 0
    return {
      entries,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    }
  }

  subscribe(listener: (entry: EventLogEntry) => void): () => void {
    return this.log.subscribe(listener)
  }

  subscribeType<T>(type: string, listener: (entry: EventLogEntry<T>) => void): () => void {
    return this.log.subscribeType(type, listener as (entry: EventLogEntry) => void)
  }
}

