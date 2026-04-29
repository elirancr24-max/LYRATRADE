/**
 * Storage abstraction interfaces for the SaaS build.
 *
 * Two implementations exist for each:
 *   - file/   ג€” thin wrappers around existing file I/O (dev, self-hosted)
 *   - supabase/ ג€” PostgreSQL via Supabase (production multi-tenant)
 *
 * In file mode, userId is ignored and the existing single-user paths are used.
 * In supabase mode, userId partitions every data operation.
 */

import type { Config } from '../config.js'
import type { ISessionStore } from '../session.js'
import type { EventLogEntry, EventLogQueryResult } from '../event-log.js'
import type { BrainExportState } from '../../domain/brain/types.js'
import type { CronJob } from '../../task/cron/engine.js'

// ==================== Config ====================

export interface IConfigStore {
  /** Load the full config object, optionally scoped to a user. */
  loadAll(userId?: string): Promise<Config>

  /** Load a single config section. */
  loadSection<K extends keyof Config>(section: K, userId?: string): Promise<Config[K]>

  /** Validate and persist a config section. Returns the validated value. */
  writeSection<K extends keyof Config>(
    section: K,
    data: unknown,
    userId?: string,
  ): Promise<Config[K]>

  /** Read the user's personal encrypted API key (Supabase Vault in prod). */
  getPersonalApiKey(userId: string): Promise<string | null>

  /** Store the user's personal encrypted API key (Supabase Vault in prod). */
  setPersonalApiKey(userId: string, key: string): Promise<void>
}

// ==================== Sessions ====================

export interface ISessionRepository {
  /**
   * Return (or lazily create) an ISessionStore for a (userId, sessionId) pair.
   * The returned store is ready to use ג€” no separate init call needed.
   */
  get(userId: string, sessionId: string): ISessionStore

  /** Returns true if the session has any stored entries. */
  exists(userId: string, sessionId: string): Promise<boolean>

  /** List all session IDs that belong to a user. */
  list(userId: string): Promise<string[]>
}

// ==================== Event Log ====================

export interface IEventLogStore {
  /** Append an event; seq is assigned by the store. */
  append(entry: Omit<EventLogEntry, 'seq'>, userId?: string): Promise<EventLogEntry>

  /** Fast in-memory query (ring buffer). userId filters when provided. */
  recent(opts: {
    afterSeq?: number
    limit?: number
    type?: string
    userId?: string
  }): EventLogEntry[]

  /** Full disk/DB query, newest-first pagination. */
  query(opts: {
    page?: number
    pageSize?: number
    type?: string
    userId?: string
  }): Promise<EventLogQueryResult>

  /** Subscribe to all appended events. Returns unsubscribe function. */
  subscribe(listener: (entry: EventLogEntry) => void): () => void

  /** Subscribe to a specific event type. Returns unsubscribe function. */
  subscribeType<T>(type: string, listener: (entry: EventLogEntry<T>) => void): () => void
}

// ==================== Brain ====================

export interface IBrainStore {
  /** Load the serialised brain state for a user (null if first run). */
  loadExport(userId: string): Promise<BrainExportState | null>

  /** Persist the full brain export after a commit. */
  saveExport(userId: string, state: BrainExportState): Promise<void>

  /** Load the persona markdown for a user. */
  loadPersona(userId: string): Promise<string>

  /** Persist the persona markdown for a user. */
  savePersona(userId: string, content: string): Promise<void>

  /** Load the heartbeat instructions markdown for a user. */
  loadHeartbeatInstructions(userId: string): Promise<string>

  /** Persist the heartbeat instructions markdown for a user. */
  saveHeartbeatInstructions(userId: string, content: string): Promise<void>
}

// ==================== Cron ====================

export interface ICronStore {
  /** Load all cron job definitions for a user. */
  loadJobs(userId: string): Promise<CronJob[]>

  /** Atomically replace the full job list for a user. */
  saveJobs(userId: string, jobs: CronJob[]): Promise<void>
}

// ==================== Bundle ====================

/** All storage backends bundled as one object, injected via EngineContext. */
export interface StorageBackend {
  config: IConfigStore
  sessions: ISessionRepository
  eventLog: IEventLogStore
  brain: IBrainStore
  cron: ICronStore
}

