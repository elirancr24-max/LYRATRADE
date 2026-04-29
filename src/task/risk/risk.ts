/**
 * Risk ג€” Portfolio risk management sub-agent.
 * Fires every 1h. Evaluates position concentration, drawdown, exposure, and correlation risk.
 */

import { createSubAgent, readSubAgentConfig, type SubAgentConfig, type SubAgentOpts, type ParsedSubAgentResponse } from '../sub-agent/factory.js'
import type { AgentCenter } from '../../core/agent-center.js'
import type { ConnectorCenter } from '../../core/connector-center.js'
import type { CronEngine } from '../cron/engine.js'
import type { ListenerRegistry } from '../../core/listener-registry.js'

export const RISK_JOB_NAME = '__risk__'

const RISK_EMITS = ['risk.done', 'risk.skip', 'risk.error'] as const

const DEFAULT_CONFIG: SubAgentConfig = {
  enabled: false,
  every: '1h',
  prompt: `You are Risk, a portfolio risk management sub-agent. Evaluate current risk:
1. Use trading tools to review all open positions across accounts
2. Check: single position >20% of portfolio, total drawdown >5%, correlated positions, leveraged exposure
3. If no positions exist, report RISK_OK

Respond in this exact format:
STATUS: RISK_OK | RISK_ALERT
LEVEL: low | medium | high | critical  (only for ALERT)
REASON: <brief explanation>
CONTENT: <specific risk alert with numbers, only for ALERT>

Examples:
STATUS: RISK_OK
REASON: Portfolio within normal parameters.

STATUS: RISK_ALERT
LEVEL: high
REASON: BTC position exceeds 30% of total NAV.
CONTENT: ג ן¸ BTC position at 31% of NAV ($15,500 / $50,000). Consider reducing to <20%.`,
}

function parseRiskResponse(raw: string): ParsedSubAgentResponse {
  const trimmed = raw.trim()
  if (!trimmed) return { shouldNotify: false, text: '', skipReason: 'empty', meta: '' }

  const statusMatch = /^\s*STATUS:\s*(RISK_OK|RISK_ALERT)\s*$/im.exec(trimmed)
  if (!statusMatch) {
    return { shouldNotify: true, text: trimmed, skipReason: '', meta: 'unparsed' }
  }

  if (statusMatch[1] === 'RISK_OK') {
    const reasonMatch = /^\s*REASON:\s*(.+?)(?=\n|$)/im.exec(trimmed)
    return { shouldNotify: false, text: '', skipReason: 'ok', meta: reasonMatch?.[1]?.trim() ?? '' }
  }

  const levelMatch = /^\s*LEVEL:\s*(\w+)/im.exec(trimmed)
  const contentMatch = /^\s*CONTENT:\s*(.+)/ims.exec(trimmed)
  const level = levelMatch?.[1]?.trim() ?? 'medium'
  const content = contentMatch?.[1]?.trim() ?? trimmed
  return { shouldNotify: true, text: content, skipReason: '', meta: level }
}

export interface RiskOpts {
  config: SubAgentConfig
  connectorCenter: ConnectorCenter
  cronEngine: CronEngine
  agentCenter: AgentCenter
  registry: ListenerRegistry
}

export async function loadRiskConfig(): Promise<SubAgentConfig> {
  return readSubAgentConfig('risk', DEFAULT_CONFIG)
}

export function createRisk(opts: RiskOpts) {
  const factoryOpts: SubAgentOpts = {
    name: 'risk',
    jobName: RISK_JOB_NAME,
    emits: RISK_EMITS,
    config: opts.config,
    connectorCenter: opts.connectorCenter,
    cronEngine: opts.cronEngine,
    agentCenter: opts.agentCenter,
    registry: opts.registry,
    sessionPreamble: 'You are operating as Risk, a portfolio risk management sub-agent (session: risk). Review history for context on previously flagged risk conditions.',
    parseResponse: parseRiskResponse,
    makeDonePayload: (text, durationMs, delivered) => ({
      reply: text,
      level: 'medium',
      durationMs,
      delivered,
    }),
    doneEvent: 'risk.done',
    skipEvent: 'risk.skip',
    errorEvent: 'risk.error',
  }
  return createSubAgent(factoryOpts)
}

