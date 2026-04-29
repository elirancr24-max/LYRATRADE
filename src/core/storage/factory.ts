/**
 * Storage backend factory ג€” returns the correct set of implementations based
 * on the STORAGE_BACKEND environment variable.
 *
 * File mode:     all data lives in data/ as JSON/JSONL files (dev, self-hosted).
 * Supabase mode: all data lives in Supabase PostgreSQL (production SaaS).
 */

import { createClient } from '@supabase/supabase-js'
import type { EventLog } from '../event-log.js'
import type { StorageBackend } from './interfaces.js'
import type { Env } from '../env.js'
import type { Database } from '../../types/supabase.js'

import { FileConfigStore } from './file/FileConfigStore.js'
import { FileSessionRepository } from './file/FileSessionRepository.js'
import { FileEventLogStore } from './file/FileEventLogStore.js'
import { FileBrainStore } from './file/FileBrainStore.js'
import { FileCronStore } from './file/FileCronStore.js'

import { SupabaseConfigStore } from './supabase/SupabaseConfigStore.js'
import { SupabaseSessionRepository } from './supabase/SupabaseSessionRepository.js'
import { SupabaseEventLogStore } from './supabase/SupabaseEventLogStore.js'
import { SupabaseBrainStore } from './supabase/SupabaseBrainStore.js'
import { SupabaseCronStore } from './supabase/SupabaseCronStore.js'

/**
 * Create the storage backend.
 *
 * The EventLog instance must be passed in because it is created before
 * the storage backend and the SupabaseEventLogStore wraps it for pub/sub.
 */
export function createStorageBackend(env: Env, eventLog: EventLog): StorageBackend {
  if (env.STORAGE_BACKEND === 'supabase') {
    const client = createClient<Database>(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!)
    return {
      config: new SupabaseConfigStore(client),
      sessions: new SupabaseSessionRepository(client),
      eventLog: new SupabaseEventLogStore(client, eventLog),
      brain: new SupabaseBrainStore(client),
      cron: new SupabaseCronStore(client),
    }
  }

  return {
    config: new FileConfigStore(),
    sessions: new FileSessionRepository(),
    eventLog: new FileEventLogStore(eventLog),
    brain: new FileBrainStore(),
    cron: new FileCronStore(),
  }
}

