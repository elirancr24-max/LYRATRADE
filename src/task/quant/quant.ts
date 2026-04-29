/**
 * Quant ג€” Technical analysis sub-agent.
 * Fires every 2h. Runs technical indicators and identifies trading signals.
 */

import { createSubAgent, readSubAgentConfig, type SubAgentConfig, type SubAgentOpts, type ParsedSubAgentResponse } from '../sub-agent/factory.js'
import type { AgentCenter } from '../../core/agent-center.js'
import type { ConnectorCenter } from '../../core/connector-center.js'
import type { CronEngine } from '../cron/engine.js'
import type { ListenerRegistry } from '../../core/listener-registry.js'

export const QUANT_JOB_NAME = '__quant__'

const QUANT_EMITS = ['quant.done', 'quant.skip', 'quant.error'] as const

const DEFAULT_CONFIG: SubAgentConfig = {
  enabled: false,
  every: '2h',
  prompt: `You are Quant, a quantitative analysis sub-agent. Run technical analysis:
1. Use analysis tools to compute RSI, MACD, Bollinger Bands on BTC/USD and key portfolio holdings
2. Identify: oversold/overbought conditions (RSI <30 or >70), MACD crossovers, BB squeezes
3. Look for confluence signals (2+ indicators agreeing)

Respond in this exact format:
STATUS: QUANT_IDLE | QUANT_SIGNAL
SIGNAL: bullish | bearish | neutral  (only for SIGNAL)
REASON: <brief explanation>
CONTENT: <detailed signal report with indicator values, only for SIGNAL>

If no strong signals: STATUS: QUANT_IDLE
If signal found: STATUS: QUANT_SIGNAL with SIGNAL type and CONTENT.
Include specific values (e.g. "RSI=28, MACD histogram turning up") in CONTENT.`,
}

function parseQuantResponse(raw: string): ParsedSubAgentResponse {
  const trimmed = raw.trim()
  if (!trimmed) return { shouldNotify: false, text: '', skipReason: 'empty', meta: '' }

  const statusMatch = /^\s*STATUS:\s*(QUANT_IDLE|QUANT_SIGNAL)\s*$/im.exec(trimmed)
  if (!statusMatch) {
    return { shouldNotify: true, text: trimmed, skipReason: '', meta: 'unparsed' }
  }

  if (statusMatch[1] === 'QUANT_IDLE') {
    const reasonMatch = /^\s*REASON:\s*(.+?)(?=\n|$)/im.exec(trimmed)
    return { shouldNotify: false, text: '', skipReason: 'idle', meta: reasonMatch?.[1]?.trim() ?? '' }
  }

  const signalMatch = /^\s*SIGNAL:\s*(\w+)/im.exec(trimmed)
  const contentMatch = /^\s*CONTENT:\s*(.+)/ims.exec(trimmed)
  const signal = signalMatch?.[1]?.trim() ?? 'neutral'
  const content = contentMatch?.[1]?.trim() ?? trimmed
  return { shouldNotify: true, text: content, skipReason: '', meta: signal }
}

export interface QuantOpts {
  config: SubAgentConfig
  connectorCenter: ConnectorCenter
  cronEngine: CronEngine
  agentCenter: AgentCenter
  registry: ListenerRegistry
}

export async function loadQuantConfig(): Promise<SubAgentConfig> {
  return readSubAgentConfig('quant', DEFAULT_CONFIG)
}

export function createQuant(opts: QuantOpts) {
  const factoryOpts: SubAgentOpts = {
    name: 'quant',
    jobName: QUANT_JOB_NAME,
    emits: QUANT_EMITS,
    config: opts.config,
    connectorCenter: opts.connectorCenter,
    cronEngine: opts.cronEngine,
    agentCenter: opts.agentCenter,
    registry: opts.registry,
    sessionPreamble: 'You are operating as Quant, a technical analysis sub-agent (session: quant). Review history for previously detected signals to avoid duplication.',
    parseResponse: parseQuantResponse,
    makeDonePayload: (text, durationMs, delivered) => ({
      reply: text,
      signal: 'neutral',
      durationMs,
      delivered,
    }),
    doneEvent: 'quant.done',
    skipEvent: 'quant.skip',
    errorEvent: 'quant.error',
  }
  return createSubAgent(factoryOpts)
}

