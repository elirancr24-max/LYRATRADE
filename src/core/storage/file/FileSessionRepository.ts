import { SessionStore } from '../../session.js'
import type { ISessionStore } from '../../session.js'
import type { ISessionRepository } from '../interfaces.js'
import { readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const SESSIONS_DIR = resolve('data', 'sessions')

/**
 * File-based session repository ג€” wraps the existing SessionStore (JSONL files).
 * userId is ignored in file mode; sessions are keyed by sessionId alone.
 */
export class FileSessionRepository implements ISessionRepository {
  private cache = new Map<string, ISessionStore>()

  get(_userId: string, sessionId: string): ISessionStore {
    if (!this.cache.has(sessionId)) {
      this.cache.set(sessionId, new SessionStore(sessionId))
    }
    return this.cache.get(sessionId)!
  }

  async exists(_userId: string, sessionId: string): Promise<boolean> {
    return this.get(_userId, sessionId).exists()
  }

  async list(_userId: string): Promise<string[]> {
    try {
      const entries = await readdir(SESSIONS_DIR, { withFileTypes: true })
      return entries
        .filter((e) => e.isFile() && e.name.endsWith('.jsonl'))
        .map((e) => e.name.replace(/\.jsonl$/, ''))
    } catch {
      return []
    }
  }
}

