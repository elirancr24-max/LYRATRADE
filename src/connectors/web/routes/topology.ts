import { Hono } from 'hono'
import type { EngineContext } from '../../../core/types.js'
import type { AgentEventMap } from '../../../core/agent-event.js'
import { AgentEvents } from '../../../core/agent-event.js'

/**
 * Topology routes: GET /
 *
 * Returns the static shape of the agent's event-driven nervous system:
 * every known event type (with `external` + optional `description`), every
 * declared producer (pure event source ג€” no subscribes), and every registered
 * listener (with its subscribes set, declared emits, and wildcard flags).
 *
 * Also returns `eventCounts` ג€” how many times each event type fired in the
 * most-recent ring-buffer window (up to 500 entries, capped at 24 h).
 * The frontend uses this to render activity badges on event nodes.
 */
export function createTopologyRoutes(ctx: EngineContext) {
  const app = new Hono()

  app.get('/', (c) => {
    const eventTypes = (Object.keys(AgentEvents) as Array<keyof AgentEventMap>).map(
      (name) => ({
        name,
        external: AgentEvents[name].external === true,
        description: AgentEvents[name].description,
      }),
    )

    const listeners = ctx.listenerRegistry.list().map((l) => ({
      name: l.name,
      subscribes: [...l.subscribes],
      emits: [...l.emits],
      subscribesWildcard: l.subscribesWildcard,
      emitsWildcard: l.emitsWildcard,
    }))

    const producers = ctx.listenerRegistry.listProducers().map((p) => ({
      name: p.name,
      emits: [...p.emits],
      emitsWildcard: p.emitsWildcard,
    }))

    // Compute per-type counts from the in-memory ring buffer (no disk I/O).
    // Filter to a 24 h window so counts represent recent activity.
    const cutoff = Date.now() - 24 * 60 * 60 * 1000
    const eventCounts: Record<string, number> = {}
    for (const entry of ctx.eventLog.recent({ limit: 500 })) {
      if (entry.ts >= cutoff) {
        eventCounts[entry.type] = (eventCounts[entry.type] ?? 0) + 1
      }
    }

    return c.json({ eventTypes, producers, listeners, eventCounts })
  })

  return app
}

