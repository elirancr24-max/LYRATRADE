/**
 * BrainRegistry ג€” per-user Brain instances for the SaaS multi-tenant build.
 *
 * In file mode the server has one Brain instance (created in main.ts).
 * In Supabase mode there can be many users ג€” each gets their own Brain,
 * loaded lazily on first request and evicted after a TTL.
 *
 * Eviction is TTL-based (default 30 s idle). A user's Brain is removed
 * from the cache if no one accesses it within the TTL. On the next access
 * it is reloaded from Supabase.
 *
 * This keeps memory bounded without a per-user engine instance.
 */

import { Brain } from './Brain.js'
import type { BrainConfig } from './Brain.js'
import type { BrainExportState } from './types.js'
import type { IBrainStore } from '../../core/storage/interfaces.js'

const TTL_MS = 30_000 // 30 seconds idle eviction

interface CachedBrain {
  brain: Brain
  lastAccessedAt: number
  evictTimer: ReturnType<typeof setTimeout>
}

export class BrainRegistry {
  private readonly cache = new Map<string, CachedBrain>()

  constructor(private readonly store: IBrainStore) {}

  /**
   * Get (or lazily create + load) the Brain for a user.
   * Resets the idle eviction timer on each access.
   */
  async get(userId: string): Promise<Brain> {
    const existing = this.cache.get(userId)
    if (existing) {
      this._resetTimer(userId, existing)
      return existing.brain
    }
    return this._load(userId)
  }

  /** Force-evict a user's Brain (e.g. after a config change). */
  evict(userId: string): void {
    const entry = this.cache.get(userId)
    if (entry) {
      clearTimeout(entry.evictTimer)
      this.cache.delete(userId)
    }
  }

  private async _load(userId: string): Promise<Brain> {
    const [exportState, persona, heartbeat] = await Promise.all([
      this.store.loadExport(userId),
      this.store.loadPersona(userId),
      this.store.loadHeartbeatInstructions(userId),
    ])

    const onCommit = async (state: BrainExportState) => {
      await this.store.saveExport(userId, state)
    }

    const config: BrainConfig = { onCommit }

    const brain = exportState
      ? Brain.restore(exportState, config)
      : new Brain(config)

    // Store the persona + heartbeat as part of the registry's knowledge
    // so callers can retrieve them without another round-trip.
    ;(brain as Brain & { _cachedPersona?: string })._cachedPersona = persona
    ;(brain as Brain & { _cachedHeartbeat?: string })._cachedHeartbeat = heartbeat

    const entry: CachedBrain = {
      brain,
      lastAccessedAt: Date.now(),
      evictTimer: this._makeTimer(userId),
    }

    this.cache.set(userId, entry)
    return brain
  }

  private _resetTimer(userId: string, entry: CachedBrain): void {
    clearTimeout(entry.evictTimer)
    entry.lastAccessedAt = Date.now()
    entry.evictTimer = this._makeTimer(userId)
  }

  private _makeTimer(userId: string): ReturnType<typeof setTimeout> {
    return setTimeout(() => {
      this.cache.delete(userId)
    }, TTL_MS)
  }
}

