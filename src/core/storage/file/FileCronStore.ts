import { readFile, writeFile, rename, mkdir, copyFile, unlink } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { CronJob } from '../../../task/cron/engine.js'
import type { ICronStore } from '../interfaces.js'

const CRON_PATH = resolve('data', 'cron', 'jobs.json')

/**
 * File-based cron store ג€” mirrors the atomic-write logic from the CronEngine
 * internals. userId is ignored in file mode (single-user).
 *
 * Preserves the Windows EPERM/EBUSY retry + copy-then-unlink fallback from
 * the original implementation ג€” required for Windows dev environments.
 */
export class FileCronStore implements ICronStore {
  async loadJobs(_userId: string): Promise<CronJob[]> {
    try {
      const raw = await readFile(CRON_PATH, 'utf-8')
      const data = JSON.parse(raw)
      return Array.isArray(data.jobs) ? (data.jobs as CronJob[]) : []
    } catch (err: unknown) {
      if (err instanceof Error && 'code' in err && (err as NodeJS.ErrnoException).code === 'ENOENT') {
        return []
      }
      throw err
    }
  }

  async saveJobs(_userId: string, jobs: CronJob[]): Promise<void> {
    await mkdir(dirname(CRON_PATH), { recursive: true })
    // Unique tmp filename to prevent rename races from concurrent callers.
    const tmp = `${CRON_PATH}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`
    await writeFile(tmp, JSON.stringify({ jobs }, null, 2), 'utf-8')

    // Windows can transiently fail rename with EPERM/EBUSY when a reader has
    // the destination file open. Retry with backoff; fall back to copy+unlink.
    let lastErr: unknown = null
    for (const delay of [0, 25, 75, 200, 500]) {
      if (delay > 0) await new Promise((r) => setTimeout(r, delay))
      try {
        await rename(tmp, CRON_PATH)
        return
      } catch (err) {
        lastErr = err
      }
    }
    try {
      await copyFile(tmp, CRON_PATH)
      await unlink(tmp).catch(() => {})
      return
    } catch {
      /* surface original error */
    }
    throw lastErr
  }
}

