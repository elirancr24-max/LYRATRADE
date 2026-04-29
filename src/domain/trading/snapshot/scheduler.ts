/**
 * Snapshot scheduler ג€” periodic snapshots via cron engine.
 *
 * Registers a cron job (`__snapshot__`) and registers a `cron.fire` listener
 * with the ListenerRegistry. When fired, captures snapshots for all accounts
 * and emits snapshot.done / snapshot.skip / snapshot.error for observability.
 */

import type { EventLogEntry } from '../../../core/event-log.js'
import type { CronFirePayload } from '../../../core/agent-event.js'
import type { CronEngine } from '../../../task/cron/engine.js'
import type { SnapshotService } from './service.js'
import type { Listener, ListenerContext } from '../../../core/listener.js'
import type { ListenerRegistry } from '../../../core/listener-registry.js'

const SNAPSHOT_JOB_NAME = '__snapshot__'

type SnapshotEmits = readonly ['snapshot.done', 'snapshot.skip', 'snapshot.error']
const SNAPSHOT_EMITS: SnapshotEmits = ['snapshot.done', 'snapshot.skip', 'snapshot.error']

export interface SnapshotConfig {
  enabled: boolean
  every: string
}

export interface SnapshotScheduler {
  start(): Promise<void>
  stop(): void
  readonly listener: Listener<'cron.fire', SnapshotEmits>
}

export function createSnapshotScheduler(deps: {
  snapshotService: SnapshotService
  cronEngine: CronEngine
  registry: ListenerRegistry
  config: SnapshotConfig
}): SnapshotScheduler {
  const { snapshotService, cronEngine, registry, config } = deps

  let processing = false
  let registered = false

  async function handleFire(
    entry: EventLogEntry<CronFirePayload>,
    ctx: ListenerContext<SnapshotEmits>,
  ): Promise<void> {
    const payload = entry.payload
    if (payload.jobName !== SNAPSHOT_JOB_NAME) return

    if (processing) {
      await ctx.emit('snapshot.skip', { reason: 'already-processing' })
      return
    }

    processing = true
    const startMs = Date.now()
    try {
      await snapshotService.takeAllSnapshots('scheduled')
      const durationMs = Date.now() - startMs
      await ctx.emit('snapshot.done', { durationMs })
    } catch (err) {
      const durationMs = Date.now() - startMs
      const error = err instanceof Error ? err.message : String(err)
      console.warn('snapshot-scheduler: error:', error)
      await ctx.emit('snapshot.error', { error, durationMs })
    } finally {
      processing = false
    }
  }

  const listener: Listener<'cron.fire', SnapshotEmits> = {
    name: 'snapshot',
    subscribes: 'cron.fire',
    emits: SNAPSHOT_EMITS,
    handle: handleFire,
  }

  return {
    listener,
    async start() {
      const existing = cronEngine.list().find(j => j.name === SNAPSHOT_JOB_NAME)
      if (existing) {
        await cronEngine.update(existing.id, {
          schedule: { kind: 'every', every: config.every },
          enabled: config.enabled,
        })
      } else {
        await cronEngine.add({
          name: SNAPSHOT_JOB_NAME,
          schedule: { kind: 'every', every: config.every },
          payload: '',
          enabled: config.enabled,
        })
      }

      if (!registered) {
        registry.register(listener)
        registered = true
      }
    },

    stop() {
      if (registered) {
        registry.unregister(listener.name)
        registered = false
      }
    },
  }
}

