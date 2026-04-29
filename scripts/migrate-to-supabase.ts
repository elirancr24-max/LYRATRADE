/**
 * One-time migration: imports existing data/  file-based data into Supabase
 * for a given userId.
 *
 * Usage:
 *   pnpm tsx scripts/migrate-to-supabase.ts --userId=<uuid>
 *
 * Idempotent — safe to run multiple times. Existing Supabase rows are
 * overwritten with the file data. Run once per user when first enabling
 * STORAGE_BACKEND=supabase for that user.
 *
 * Prerequisites:
 *   - SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment
 *   - SQL migrations 001_users.sql and 002_storage.sql applied
 *   - data/ directory populated (normal file-mode operation)
 */

import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../src/types/supabase.js'

// ==================== CLI args ====================

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=')
    return [k, v]
  }),
)

const userId = args['userId']
if (!userId) {
  console.error('Usage: pnpm tsx scripts/migrate-to-supabase.ts --userId=<uuid>')
  process.exit(1)
}

const supabaseUrl = process.env['SUPABASE_URL']
const serviceKey = process.env['SUPABASE_SERVICE_ROLE_KEY']
if (!supabaseUrl || !serviceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const client = createClient<Database>(supabaseUrl, serviceKey)

// ==================== Helpers ====================

async function readJson<T>(path: string): Promise<T | null> {
  try {
    const raw = await readFile(resolve(path), 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

async function readText(path: string, fallback = ''): Promise<string> {
  try {
    return await readFile(resolve(path), 'utf-8')
  } catch {
    return fallback
  }
}

async function ok(label: string, promise: Promise<unknown>): Promise<void> {
  try {
    await promise
    console.log(`✓ ${label}`)
  } catch (err) {
    console.error(`✗ ${label}: ${err instanceof Error ? err.message : String(err)}`)
  }
}

// ==================== Migration steps ====================

async function migrateBrain(): Promise<void> {
  const brainExport = await readJson('data/brain/commit.json')
  const persona = await readText('data/brain/persona.md')
  const heartbeat = await readText('data/brain/heartbeat.md')
  const frontalLobe = await readText('data/brain/frontal-lobe.md')

  await ok('brain_states', client.from('brain_states').upsert(
    {
      user_id: userId,
      brain_export: brainExport as unknown,
      frontal_lobe: frontalLobe,
      persona,
      heartbeat_instructions: heartbeat,
      updated_at: new Date().toISOString(),
    } as Database['public']['Tables']['brain_states']['Insert'],
    { onConflict: 'user_id' },
  ))
}

async function migrateCronJobs(): Promise<void> {
  const data = await readJson<{ jobs: unknown[] }>('data/cron/jobs.json')
  const jobs = data?.jobs ?? []

  // Delete existing, then insert.
  await client.from('cron_jobs').delete().eq('user_id', userId)

  if (jobs.length === 0) {
    console.log('✓ cron_jobs (none)')
    return
  }

  const rows = jobs.map((job: unknown) => {
    const j = job as { id: string }
    return { id: j.id, user_id: userId, definition: job }
  })

  await ok(`cron_jobs (${rows.length})`, client.from('cron_jobs').insert(
    rows as Database['public']['Tables']['cron_jobs']['Insert'][],
  ))
}

async function migrateSessions(): Promise<void> {
  let sessionFiles: string[] = []
  try {
    const entries = await readdir(resolve('data/sessions'), { withFileTypes: true })
    sessionFiles = entries
      .filter((e) => e.isFile() && e.name.endsWith('.jsonl'))
      .map((e) => e.name)
  } catch {
    console.log('✓ sessions (none)')
    return
  }

  for (const file of sessionFiles) {
    const sessionId = file.replace(/\.jsonl$/, '')
    const raw = await readText(`data/sessions/${file}`)
    const entries = raw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        try { return JSON.parse(line) } catch { return null }
      })
      .filter(Boolean)

    await ok(`sessions/${sessionId}`, client.from('sessions').upsert(
      {
        id: sessionId,
        user_id: userId,
        entries: entries as unknown[],
        updated_at: new Date().toISOString(),
      } as Database['public']['Tables']['sessions']['Insert'],
      { onConflict: 'user_id,id' },
    ))
  }
}

async function migrateConfig(): Promise<void> {
  const CONFIG_DIR = 'data/config'
  let files: string[] = []
  try {
    const entries = await readdir(resolve(CONFIG_DIR), { withFileTypes: true })
    files = entries.filter((e) => e.isFile() && e.name.endsWith('.json')).map((e) => e.name)
  } catch {
    console.log('✓ user_configs (none)')
    return
  }

  for (const file of files) {
    const section = file.replace(/\.json$/, '')
    const data = await readJson(`${CONFIG_DIR}/${file}`)
    if (!data) continue

    await ok(`user_configs/${section}`, client.from('user_configs').upsert(
      {
        user_id: userId,
        section,
        data: data as unknown,
        updated_at: new Date().toISOString(),
      } as Database['public']['Tables']['user_configs']['Insert'],
      { onConflict: 'user_id,section' },
    ))
  }
}

// ==================== Main ====================

console.log(`\nMigrating data/ → Supabase for userId=${userId}\n`)

await Promise.all([
  migrateBrain(),
  migrateCronJobs(),
  migrateSessions(),
  migrateConfig(),
])

console.log('\nDone.')
