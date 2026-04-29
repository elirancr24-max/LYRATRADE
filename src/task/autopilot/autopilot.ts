/**
 * Autopilot ג€” Autonomous strategy execution sub-agent.
 * Fires every 5m. Reads strategy rules from the brain frontal lobe and executes when conditions are met.
 * Has a built-in safety check ג€” will NOT place orders without explicit strategy rules defined.
 */

import { createSubAgent, readSubAgentConfig, type SubAgentConfig, type SubAgentOpts, type ParsedSubAgentResponse } from '../sub-agent/factory.js'
import type { AgentCenter } from '../../core/agent-center.js'
import type { ConnectorCenter } from '../../core/connector-center.js'
import type { CronEngine } from '../cron/engine.js'
import type { ListenerRegistry } from '../../core/listener-registry.js'

export const AUTOPILOT_JOB_NAME = '__autopilot__'

const AUTOPILOT_EMITS = ['autopilot.done', 'autopilot.skip', 'autopilot.error'] as const

const DEFAULT_CONFIG: SubAgentConfig = {
  enabled: false,
  every: '5m',
  prompt: `You are Autopilot, an autonomous trading strategy sub-agent.

SAFETY FIRST: Only act if the user has defined explicit strategy rules in the brain frontal lobe.
1. Read the current frontal lobe (brain notes) for any active strategy rules
2. If no strategy rules defined ג†’ STATUS: AUTOPILOT_IDLE, REASON: no strategy configured
3. If rules defined, check if current market conditions trigger them using available tools
4. If a rule triggers, describe the recommended action ג€” do NOT execute trades, only recommend

Respond in this exact format:
STATUS: AUTOPILOT_IDLE | AUTOPILOT_ACT
ACTION: buy | sell | rebalance | alert  (only for ACT)
REASON: <brief explanation>
CONTENT: <recommended action with specifics ג€” symbol, size, reasoning ג€” only for ACT>

Never recommend more than one trade action per cycle.
Always explain which strategy rule was triggered in CONTENT.`,
}

function parseAutopilotResponse(raw: string): ParsedSubAgentResponse {
  const trimmed = raw.trim()
  if (!trimmed) return { shouldNotify: false, text: '', skipReason: 'empty', meta: '' }

  const statusMatch = /^\s*STATUS:\s*(AUTOPILOT_IDLE|AUTOPILOT_ACT)\s*$/im.exec(trimmed)
  if (!statusMatch) {
    return { shouldNotify: true, text: trimmed, skipReason: '', meta: 'unparsed' }
  }

  if (statusMatch[1] === 'AUTOPILOT_IDLE') {
    const reasonMatch = /^\s*REASON:\s*(.+?)(?=\n|$)/im.exec(trimmed)
    return { shouldNotify: false, text: '', skipReason: 'idle', meta: reasonMatch?.[1]?.trim() ?? '' }
  }

  const actionMatch = /^\s*ACTION:\s*(\w+)/im.exec(trimmed)
  const contentMatch = /^\s*CONTENT:\s*(.+)/ims.exec(trimmed)
  const action = actionMatch?.[1]?.trim() ?? 'alert'
  const content = contentMatch?.[1]?.trim() ?? trimmed
  return { shouldNotify: true, text: content, skipReason: '', meta: action }
}

export interface AutopilotOpts {
  config: SubAgentConfig
  connectorCenter: ConnectorCenter
  cronEngine: CronEngine
  agentCenter: AgentCenter
  registry: ListenerRegistry
}

export async function loadAutopilotConfig(): Promise<SubAgentConfig> {
  return readSubAgentConfig('autopilot', DEFAULT_CONFIG)
}

export function createAutopilot(opts: AutopilotOpts) {
  const factoryOpts: SubAgentOpts = {
    name: 'autopilot',
    jobName: AUTOPILOT_JOB_NAME,
    emits: AUTOPILOT_EMITS,
    config: opts.config,
    connectorCenter: opts.connectorCenter,
    cronEngine: opts.cronEngine,
    agentCenter: opts.agentCenter,
    registry: opts.registry,
    sessionPreamble: 'You are operating as Autopilot, an autonomous strategy sub-agent (session: autopilot). Review history to avoid duplicate recommendations.',
    parseResponse: parseAutopilotResponse,
    makeDonePayload: (text, durationMs, delivered) => ({
      reply: text,
      action: 'alert',
      durationMs,
      delivered,
    }),
    doneEvent: 'autopilot.done',
    skipEvent: 'autopilot.skip',
    errorEvent: 'autopilot.error',
  }
  return createSubAgent(factoryOpts)
}

