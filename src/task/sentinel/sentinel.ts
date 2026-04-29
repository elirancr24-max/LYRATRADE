/**
 * Sentinel ג€” Market monitoring sub-agent.
 * Fires every 15m. Scans for significant price movements, breakouts, unusual volume.
 * Delivers an alert to the main connector if anything noteworthy is detected.
 */

import { createSubAgent, readSubAgentConfig, type SubAgentConfig, type SubAgentOpts, type ParsedSubAgentResponse } from '../sub-agent/factory.js'
import type { AgentCenter } from '../../core/agent-center.js'
import type { ConnectorCenter } from '../../core/connector-center.js'
import type { CronEngine } from '../cron/engine.js'
import type { ListenerRegistry } from '../../core/listener-registry.js'

export const SENTINEL_JOB_NAME = '__sentinel__'

const SENTINEL_EMITS = ['sentinel.done', 'sentinel.skip', 'sentinel.error'] as const

const DEFAULT_CONFIG: SubAgentConfig = {
  enabled: false,
  every: '15m',
  prompt: `You are Sentinel, a market monitoring sub-agent. Scan the current market situation:
1. Use available market tools to check prices and recent movements of key assets
2. Look for: price moves >2% in 1h, unusual volume, breaking news, technical breakouts
3. Cross-reference with the portfolio positions if available

Respond in this exact format:
STATUS: SENTINEL_CLEAR | SENTINEL_ALERT
SEVERITY: low | medium | high  (only for ALERT)
REASON: <brief explanation>
CONTENT: <actionable alert message, only for ALERT>

If nothing significant: STATUS: SENTINEL_CLEAR
If alert needed: STATUS: SENTINEL_ALERT with SEVERITY and CONTENT.`,
}

function parseSentinelResponse(raw: string): ParsedSubAgentResponse {
  const trimmed = raw.trim()
  if (!trimmed) return { shouldNotify: false, text: '', skipReason: 'empty', meta: '' }

  const statusMatch = /^\s*STATUS:\s*(SENTINEL_CLEAR|SENTINEL_ALERT)\s*$/im.exec(trimmed)
  if (!statusMatch) {
    return { shouldNotify: true, text: trimmed, skipReason: '', meta: 'unparsed' }
  }

  if (statusMatch[1] === 'SENTINEL_CLEAR') {
    const reasonMatch = /^\s*REASON:\s*(.+?)(?=\n|$)/im.exec(trimmed)
    return { shouldNotify: false, text: '', skipReason: 'clear', meta: reasonMatch?.[1]?.trim() ?? '' }
  }

  const severityMatch = /^\s*SEVERITY:\s*(\w+)/im.exec(trimmed)
  const contentMatch = /^\s*CONTENT:\s*(.+)/ims.exec(trimmed)
  const severity = severityMatch?.[1]?.trim() ?? 'medium'
  const content = contentMatch?.[1]?.trim() ?? trimmed

  return { shouldNotify: true, text: content, skipReason: '', meta: severity }
}

export interface SentinelOpts {
  config: SubAgentConfig
  connectorCenter: ConnectorCenter
  cronEngine: CronEngine
  agentCenter: AgentCenter
  registry: ListenerRegistry
}

export async function loadSentinelConfig(): Promise<SubAgentConfig> {
  return readSubAgentConfig('sentinel', DEFAULT_CONFIG)
}

export function createSentinel(opts: SentinelOpts) {
  const factoryOpts: SubAgentOpts = {
    name: 'sentinel',
    jobName: SENTINEL_JOB_NAME,
    emits: SENTINEL_EMITS,
    config: opts.config,
    connectorCenter: opts.connectorCenter,
    cronEngine: opts.cronEngine,
    agentCenter: opts.agentCenter,
    registry: opts.registry,
    sessionPreamble: 'You are operating as Sentinel, a market monitoring sub-agent (session: sentinel). Review the conversation history for context on past alerts.',
    parseResponse: parseSentinelResponse,
    makeDonePayload: (text, durationMs, delivered) => ({
      reply: text,
      severity: 'medium',
      durationMs,
      delivered,
    }),
    doneEvent: 'sentinel.done',
    skipEvent: 'sentinel.skip',
    errorEvent: 'sentinel.error',
  }
  return createSubAgent(factoryOpts)
}

