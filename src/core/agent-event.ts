/**
 * Agent Event Type System ג€” typed event registry with runtime validation.
 *
 * `AgentEvents` is the single source of truth: each event type maps to a
 * metadata record holding its TypeBox schema, whether it's externally
 * ingestable, and an optional human-readable description.
 *
 * `AgentEventSchemas` and `isExternalEventType` are derived views exposed
 * for ergonomics and backward compatibility.
 *
 * Adding a new event type:
 *   1. Define its payload interface
 *   2. Add it to `AgentEventMap`
 *   3. Add an entry to `AgentEvents` with schema + (optional) external/description
 */

import { Type, type TSchema } from '@sinclair/typebox'
import AjvPkg from 'ajv'

// Re-export CronFirePayload from its canonical location
export type { CronFirePayload } from '../task/cron/engine.js'

// ==================== Payload Interfaces ====================

export interface CronDonePayload {
  jobId: string
  jobName: string
  reply: string
  durationMs: number
}

export interface CronErrorPayload {
  jobId: string
  jobName: string
  error: string
  durationMs: number
}

export interface HeartbeatDonePayload {
  reply: string
  reason: string
  durationMs: number
  delivered: boolean
}

export interface HeartbeatSkipPayload {
  reason: string
  parsedReason?: string
}

export interface HeartbeatErrorPayload {
  error: string
  durationMs: number
}

export interface MessageReceivedPayload {
  channel: string
  to: string
  prompt: string
}

export interface MessageSentPayload {
  channel: string
  to: string
  prompt: string
  reply: string
  durationMs: number
}

export interface TaskRequestedPayload {
  prompt: string
  /** Route this task to an isolated session instead of the shared `task/default`. */
  sessionId?: string
  /** Suppress connector notification ג€” useful for headless/background callers. */
  silent?: boolean
}

export interface TaskDonePayload {
  prompt: string
  reply: string
  durationMs: number
}

export interface TaskErrorPayload {
  prompt: string
  error: string
  durationMs: number
}

// ==================== Sub-agent Payloads ====================

export interface SentinelDonePayload {
  reply: string
  severity: string
  durationMs: number
  delivered: boolean
}
export interface SentinelSkipPayload { reason: string; parsedReason?: string }
export interface SentinelErrorPayload { error: string; durationMs: number }

export interface ScribeDonePayload {
  reply: string
  durationMs: number
  delivered: boolean
}
export interface ScribeSkipPayload { reason: string; parsedReason?: string }
export interface ScribeErrorPayload { error: string; durationMs: number }

export interface RiskDonePayload {
  reply: string
  level: string
  durationMs: number
  delivered: boolean
}
export interface RiskSkipPayload { reason: string; parsedReason?: string }
export interface RiskErrorPayload { error: string; durationMs: number }

export interface QuantDonePayload {
  reply: string
  signal: string
  durationMs: number
  delivered: boolean
}
export interface QuantSkipPayload { reason: string; parsedReason?: string }
export interface QuantErrorPayload { error: string; durationMs: number }

export interface AutopilotDonePayload {
  reply: string
  action: string
  durationMs: number
  delivered: boolean
}
export interface AutopilotSkipPayload { reason: string; parsedReason?: string }
export interface AutopilotErrorPayload { error: string; durationMs: number }

export interface SnapshotDonePayload { durationMs: number }
export interface SnapshotSkipPayload { reason: string }
export interface SnapshotErrorPayload { error: string; durationMs: number }

// ==================== Event Map ====================

// Import the actual CronFirePayload type for use in the map
import type { CronFirePayload } from '../task/cron/engine.js'

export interface AgentEventMap {
  'cron.fire': CronFirePayload
  'cron.done': CronDonePayload
  'cron.error': CronErrorPayload
  'heartbeat.done': HeartbeatDonePayload
  'heartbeat.skip': HeartbeatSkipPayload
  'heartbeat.error': HeartbeatErrorPayload
  'message.received': MessageReceivedPayload
  'message.sent': MessageSentPayload
  'task.requested': TaskRequestedPayload
  'task.done': TaskDonePayload
  'task.error': TaskErrorPayload
  'sentinel.done': SentinelDonePayload
  'sentinel.skip': SentinelSkipPayload
  'sentinel.error': SentinelErrorPayload
  'scribe.done': ScribeDonePayload
  'scribe.skip': ScribeSkipPayload
  'scribe.error': ScribeErrorPayload
  'risk.done': RiskDonePayload
  'risk.skip': RiskSkipPayload
  'risk.error': RiskErrorPayload
  'quant.done': QuantDonePayload
  'quant.skip': QuantSkipPayload
  'quant.error': QuantErrorPayload
  'autopilot.done': AutopilotDonePayload
  'autopilot.skip': AutopilotSkipPayload
  'autopilot.error': AutopilotErrorPayload
  'snapshot.done': SnapshotDonePayload
  'snapshot.skip': SnapshotSkipPayload
  'snapshot.error': SnapshotErrorPayload
}

// ==================== TypeBox Schemas ====================

const CronFireSchema = Type.Object({
  jobId: Type.String(),
  jobName: Type.String(),
  payload: Type.String(),
})

const CronDoneSchema = Type.Object({
  jobId: Type.String(),
  jobName: Type.String(),
  reply: Type.String(),
  durationMs: Type.Number(),
})

const CronErrorSchema = Type.Object({
  jobId: Type.String(),
  jobName: Type.String(),
  error: Type.String(),
  durationMs: Type.Number(),
})

const HeartbeatDoneSchema = Type.Object({
  reply: Type.String(),
  reason: Type.String(),
  durationMs: Type.Number(),
  delivered: Type.Boolean(),
})

const HeartbeatSkipSchema = Type.Object({
  reason: Type.String(),
  parsedReason: Type.Optional(Type.String()),
})

const HeartbeatErrorSchema = Type.Object({
  error: Type.String(),
  durationMs: Type.Number(),
})

const MessageReceivedSchema = Type.Object({
  channel: Type.String(),
  to: Type.String(),
  prompt: Type.String(),
})

const MessageSentSchema = Type.Object({
  channel: Type.String(),
  to: Type.String(),
  prompt: Type.String(),
  reply: Type.String(),
  durationMs: Type.Number(),
})

const TaskRequestedSchema = Type.Object({
  prompt: Type.String(),
})

const TaskDoneSchema = Type.Object({
  prompt: Type.String(),
  reply: Type.String(),
  durationMs: Type.Number(),
})

const TaskErrorSchema = Type.Object({
  prompt: Type.String(),
  error: Type.String(),
  durationMs: Type.Number(),
})

// Sub-agent schemas
const SubAgentSkipSchema = Type.Object({
  reason: Type.String(),
  parsedReason: Type.Optional(Type.String()),
})
const SubAgentErrorSchema = Type.Object({
  error: Type.String(),
  durationMs: Type.Number(),
})

const SentinelDoneSchema = Type.Object({
  reply: Type.String(),
  severity: Type.String(),
  durationMs: Type.Number(),
  delivered: Type.Boolean(),
})
const ScribeDoneSchema = Type.Object({
  reply: Type.String(),
  durationMs: Type.Number(),
  delivered: Type.Boolean(),
})
const RiskDoneSchema = Type.Object({
  reply: Type.String(),
  level: Type.String(),
  durationMs: Type.Number(),
  delivered: Type.Boolean(),
})
const QuantDoneSchema = Type.Object({
  reply: Type.String(),
  signal: Type.String(),
  durationMs: Type.Number(),
  delivered: Type.Boolean(),
})
const AutopilotDoneSchema = Type.Object({
  reply: Type.String(),
  action: Type.String(),
  durationMs: Type.Number(),
  delivered: Type.Boolean(),
})

// ==================== AgentEvents ג€” metadata registry ====================

export interface AgentEventMeta {
  /** TypeBox schema for runtime payload validation. */
  schema: TSchema
  /** If true, this event type may be ingested from outside the process
   *  (HTTP webhook, external API). Internal-only types cannot be
   *  forged by external callers. Default: false. */
  external?: boolean
  /** Optional human-readable description ג€” surfaced in topology UI tooltips. */
  description?: string
}

/** Single source of truth ג€” metadata for every registered event type. */
export const AgentEvents: { [K in keyof AgentEventMap]: AgentEventMeta } = {
  'cron.fire': {
    schema: CronFireSchema,
    description: 'Cron scheduler timer fired for a registered job.',
  },
  'cron.done': {
    schema: CronDoneSchema,
    description: 'Cron job was routed through the AI and completed successfully.',
  },
  'cron.error': {
    schema: CronErrorSchema,
    description: 'Cron job routing through the AI failed.',
  },
  'heartbeat.done': {
    schema: HeartbeatDoneSchema,
    description: 'Heartbeat produced content and (attempted to) deliver a notification.',
  },
  'heartbeat.skip': {
    schema: HeartbeatSkipSchema,
    description: 'Heartbeat fired but no notification was sent (HEARTBEAT_OK, duplicate, outside active hours, or empty).',
  },
  'heartbeat.error': {
    schema: HeartbeatErrorSchema,
    description: 'Heartbeat invocation errored.',
  },
  'message.received': {
    schema: MessageReceivedSchema,
    description: 'A user message arrived on a connector (Web chat, Telegram, etc.).',
  },
  'message.sent': {
    schema: MessageSentSchema,
    description: 'An assistant reply was dispatched on a connector.',
  },
  'task.requested': {
    schema: TaskRequestedSchema,
    external: true,
    description: 'External caller asked Alice to run a one-shot task with the given prompt. Ingestible via POST /api/events/ingest.',
  },
  'task.done': {
    schema: TaskDoneSchema,
    description: 'A requested task completed and its reply was dispatched.',
  },
  'task.error': {
    schema: TaskErrorSchema,
    description: 'A requested task failed during execution.',
  },
  'sentinel.done': { schema: SentinelDoneSchema, description: 'Sentinel detected a market alert and delivered it.' },
  'sentinel.skip': { schema: SubAgentSkipSchema, description: 'Sentinel fired but found nothing noteworthy.' },
  'sentinel.error': { schema: SubAgentErrorSchema, description: 'Sentinel invocation errored.' },
  'scribe.done': { schema: ScribeDoneSchema, description: 'Scribe produced a news briefing and delivered it.' },
  'scribe.skip': { schema: SubAgentSkipSchema, description: 'Scribe fired but found nothing to report.' },
  'scribe.error': { schema: SubAgentErrorSchema, description: 'Scribe invocation errored.' },
  'risk.done': { schema: RiskDoneSchema, description: 'Risk agent detected a risk condition and delivered an alert.' },
  'risk.skip': { schema: SubAgentSkipSchema, description: 'Risk agent fired but portfolio is within limits.' },
  'risk.error': { schema: SubAgentErrorSchema, description: 'Risk agent invocation errored.' },
  'quant.done': { schema: QuantDoneSchema, description: 'Quant agent produced a technical signal and delivered it.' },
  'quant.skip': { schema: SubAgentSkipSchema, description: 'Quant agent fired but found no signal.' },
  'quant.error': { schema: SubAgentErrorSchema, description: 'Quant agent invocation errored.' },
  'autopilot.done': { schema: AutopilotDoneSchema, description: 'Autopilot took or recommended an action.' },
  'autopilot.skip': { schema: SubAgentSkipSchema, description: 'Autopilot fired but no strategy conditions met.' },
  'autopilot.error': { schema: SubAgentErrorSchema, description: 'Autopilot invocation errored.' },
  'snapshot.done': {
    schema: Type.Object({ durationMs: Type.Number() }),
    description: 'Portfolio snapshot captured for all accounts.',
  },
  'snapshot.skip': {
    schema: Type.Object({ reason: Type.String() }),
    description: 'Snapshot skipped (already processing or no accounts).',
  },
  'snapshot.error': {
    schema: Type.Object({ error: Type.String(), durationMs: Type.Number() }),
    description: 'Portfolio snapshot failed.',
  },
}

// ==================== Derived views ====================

/** Schemas-only map ג€” derived for Ajv compilation and existing consumers. */
export const AgentEventSchemas: { [K in keyof AgentEventMap]: TSchema } =
  Object.fromEntries(
    (Object.keys(AgentEvents) as Array<keyof AgentEventMap>).map(
      (k) => [k, AgentEvents[k].schema],
    ),
  ) as { [K in keyof AgentEventMap]: TSchema }

/** Whether this event type may be ingested from outside the process. */
export function isExternalEventType(type: string): boolean {
  return (
    type in AgentEvents &&
    AgentEvents[type as keyof AgentEventMap].external === true
  )
}

// ==================== Runtime Validation ====================

// Ajv ESM interop (same pattern as openclaw/gateway/protocol)
const ajv = new (AjvPkg as unknown as new (opts?: object) => import('ajv').default)({
  allErrors: true,
  strict: false,
})

const validators = new Map<string, ReturnType<typeof ajv.compile>>()
for (const [type, meta] of Object.entries(AgentEvents)) {
  validators.set(type, ajv.compile(meta.schema))
}

/**
 * Validate a payload against its registered schema.
 * - Registered type + valid payload ג†’ returns silently
 * - Registered type + invalid payload ג†’ throws Error
 * - Unregistered type ג†’ returns silently (no schema to check)
 */
export function validateEventPayload(type: string, payload: unknown): void {
  const validate = validators.get(type)
  if (!validate) return
  if (!validate(payload)) {
    const errors = validate.errors?.map(e => `${e.instancePath || '/'} ${e.message}`).join('; ')
    throw new Error(`Invalid payload for event "${type}": ${errors}`)
  }
}

