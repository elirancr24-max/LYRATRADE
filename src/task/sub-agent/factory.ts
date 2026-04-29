/**
 * Shared sub-agent factory ג€” generic periodic AI agent built on cron + event system.
 *
 * All 5 sub-agents (Sentinel, Scribe, Risk, Quant, Autopilot) use this factory.
 * Each sub-agent has its own session, cron job, listener, and event types.
 * Follow the same pattern as Heartbeat but with per-agent response parsing and payload shapes.
 */

import { readFile, writeFile, mkdir } from 'fs/promises'
import { resolve } from 'path'
import type { AgentCenter } from '../../core/agent-center.js'
import { SessionStore } from '../../core/session.js'
import type { ConnectorCenter } from '../../core/connector-center.js'
import type { CronEngine } from '../cron/engine.js'
import type { Listener, ListenerContext } from '../../core/listener.js'
import type { ListenerRegistry } from '../../core/listener-registry.js'
import type { AgentEventMap } from '../../core/agent-event.js'
import type { EventLogEntry } from '../../core/event-log.js'
import type { CronFirePayload } from '../../core/agent-event.js'

const CONFIG_DIR = resolve('data/config')

// ==================== Config ====================

export interface SubAgentConfig {
  enabled: boolean
  every: string
  prompt: string
}

export async function readSubAgentConfig(name: string, defaults: SubAgentConfig): Promise<SubAgentConfig> {
  try {
    const raw = JSON.parse(await readFile(resolve(CONFIG_DIR, `${name}.json`), 'utf-8'))
    return { ...defaults, ...(raw as Partial<SubAgentConfig>) }
  } catch {
    await mkdir(CONFIG_DIR, { recursive: true })
    await writeFile(resolve(CONFIG_DIR, `${name}.json`), JSON.stringify(defaults, null, 2) + '\n')
    return defaults
  }
}

export async function writeSubAgentConfig(name: string, config: SubAgentConfig): Promise<void> {
  await mkdir(CONFIG_DIR, { recursive: true })
  await writeFile(resolve(CONFIG_DIR, `${name}.json`), JSON.stringify(config, null, 2) + '\n')
}

// ==================== Parsed Response ====================

export interface ParsedSubAgentResponse {
  shouldNotify: boolean
  text: string
  skipReason: string
  meta: string
}

// ==================== Cycle ====================

export interface RunCycleOpts {
  prompt: string
  sessionPreamble: string
  agentCenter: AgentCenter
  session: SessionStore
  connectorCenter: ConnectorCenter
  parseResponse: (raw: string) => ParsedSubAgentResponse
  onDone: (text: string, durationMs: number, delivered: boolean) => Promise<void>
  onSkip: (reason: string, parsedReason?: string) => Promise<void>
  onError: (error: string, durationMs: number) => Promise<void>
  now: () => number
}

/** Core logic shared by all sub-agents. */
export async function runCycle(opts: RunCycleOpts): Promise<void> {
  const { prompt, sessionPreamble, agentCenter, session, connectorCenter,
    parseResponse, onDone, onSkip, onError, now } = opts
  const startMs = now()
  try {
    const result = await agentCenter.askWithSession(prompt, session, {
      historyPreamble: sessionPreamble,
    })
    const durationMs = now() - startMs
    const parsed = parseResponse(result.text)

    if (!parsed.shouldNotify) {
      await onSkip(parsed.skipReason, parsed.meta || undefined)
      return
    }

    const text = parsed.text
    if (!text.trim()) {
      await onSkip('empty', undefined)
      return
    }

    let delivered = false
    try {
      const r = await connectorCenter.notify(text, { media: result.media, source: 'task' })
      delivered = r.delivered
    } catch (sendErr) {
      console.warn('sub-agent: notify failed:', sendErr)
    }

    await onDone(text, durationMs, delivered)
  } catch (err) {
    const durationMs = now() - startMs
    await onError(err instanceof Error ? err.message : String(err), durationMs)
  }
}

// ==================== Types ====================

export type SubAgentEmits = readonly (keyof AgentEventMap)[]

export interface SubAgentOpts {
  /** Agent name ג€” used for session path and log prefixes. */
  name: string
  /** Cron job name (must start with __). */
  jobName: string
  /** Event types this agent emits. */
  emits: SubAgentEmits
  /** Config from disk. */
  config: SubAgentConfig
  connectorCenter: ConnectorCenter
  cronEngine: CronEngine
  agentCenter: AgentCenter
  registry: ListenerRegistry
  /** System prompt preamble injected into history. */
  sessionPreamble: string
  /** Parse the AI response into a notification decision. */
  parseResponse: (raw: string) => ParsedSubAgentResponse
  /** Build the done event payload. */
  makeDonePayload: (text: string, durationMs: number, delivered: boolean) => AgentEventMap[keyof AgentEventMap]
  doneEvent: keyof AgentEventMap
  skipEvent: keyof AgentEventMap
  errorEvent: keyof AgentEventMap
  session?: SessionStore
  now?: () => number
}

export interface SubAgent {
  start(): Promise<void>
  stop(): void
  setEnabled(enabled: boolean): Promise<void>
  isEnabled(): boolean
  readonly name: string
}

// ==================== Factory ====================

export function createSubAgent(opts: SubAgentOpts): SubAgent {
  const { name, jobName, config, connectorCenter, cronEngine, agentCenter, registry } = opts
  const session = opts.session ?? new SessionStore(name)
  const now = opts.now ?? Date.now

  let jobId: string | null = null
  let processing = false
  let enabled = config.enabled
  let registered = false

  async function handleFire(
    entry: EventLogEntry<CronFirePayload>,
    ctx: ListenerContext<SubAgentEmits>,
  ): Promise<void> {
    if (entry.payload.jobName !== jobName) return
    if (processing) return
    processing = true
    console.log(`${name}: firing`)

    await runCycle({
      prompt: entry.payload.payload,
      sessionPreamble: opts.sessionPreamble,
      agentCenter,
      session,
      connectorCenter,
      parseResponse: opts.parseResponse,
      now,
      onDone: async (text, durationMs, delivered) => {
        console.log(`${name}: done delivered=${delivered} (${durationMs}ms)`)
        // Type assertion needed because the factory is generic over event names
        await (ctx.emit as (t: keyof AgentEventMap, p: unknown) => Promise<unknown>)(
          opts.doneEvent,
          opts.makeDonePayload(text, durationMs, delivered),
        )
      },
      onSkip: async (reason, parsedReason) => {
        console.log(`${name}: skip reason=${reason}`)
        await (ctx.emit as (t: keyof AgentEventMap, p: unknown) => Promise<unknown>)(
          opts.skipEvent,
          { reason, ...(parsedReason ? { parsedReason } : {}) },
        )
      },
      onError: async (error, durationMs) => {
        console.error(`${name}: error: ${error}`)
        await (ctx.emit as (t: keyof AgentEventMap, p: unknown) => Promise<unknown>)(
          opts.errorEvent,
          { error, durationMs },
        )
      },
    })

    processing = false
  }

  const listener: Listener<'cron.fire', SubAgentEmits> = {
    name,
    subscribes: 'cron.fire',
    emits: opts.emits,
    handle: handleFire,
  }

  async function ensureJobAndListener(): Promise<void> {
    const existing = cronEngine.list().find((j) => j.name === jobName)
    if (existing) {
      jobId = existing.id
      await cronEngine.update(existing.id, {
        schedule: { kind: 'every', every: config.every },
        payload: config.prompt,
        enabled,
      })
    } else {
      jobId = await cronEngine.add({
        name: jobName,
        schedule: { kind: 'every', every: config.every },
        payload: config.prompt,
        enabled,
      })
    }
    if (!registered) {
      registry.register(listener)
      registered = true
    }
  }

  return {
    name,
    async start() {
      await ensureJobAndListener()
      if (enabled) console.log(`${name}: started (every ${config.every})`)
    },
    stop() {
      if (registered) {
        registry.unregister(listener.name)
        registered = false
      }
    },
    async setEnabled(newEnabled: boolean) {
      enabled = newEnabled
      await ensureJobAndListener()
      await writeSubAgentConfig(name, { ...config, enabled: newEnabled })
    },
    isEnabled() { return enabled },
  }
}

