/**
 * Scribe ג€” News summarization sub-agent.
 * Fires every 30m. Reads recent news feeds and produces a brief market intelligence report.
 */

import { createSubAgent, readSubAgentConfig, type SubAgentConfig, type SubAgentOpts, type ParsedSubAgentResponse } from '../sub-agent/factory.js'
import type { AgentCenter } from '../../core/agent-center.js'
import type { ConnectorCenter } from '../../core/connector-center.js'
import type { CronEngine } from '../cron/engine.js'
import type { ListenerRegistry } from '../../core/listener-registry.js'

export const SCRIBE_JOB_NAME = '__scribe__'

const SCRIBE_EMITS = ['scribe.done', 'scribe.skip', 'scribe.error'] as const

const DEFAULT_CONFIG: SubAgentConfig = {
  enabled: false,
  every: '30m',
  prompt: `You are Scribe, a financial news intelligence sub-agent. Your job:
1. Use the news tools (grepNews, globNews, readNews) to fetch recent articles from the last 30 minutes
2. Identify the 3-5 most market-relevant headlines
3. Write a concise briefing (3-5 sentences) highlighting key themes and potential market impact

Respond in this exact format:
STATUS: QUIET | BRIEFING
REASON: <brief explanation of your decision>
CONTENT: <the news briefing, only when STATUS is BRIEFING>

If no significant news: STATUS: QUIET
If briefing ready: STATUS: BRIEFING with CONTENT.
Keep CONTENT under 200 words. Focus on actionable market intelligence.`,
}

function parseScribeResponse(raw: string): ParsedSubAgentResponse {
  const trimmed = raw.trim()
  if (!trimmed) return { shouldNotify: false, text: '', skipReason: 'empty', meta: '' }

  const statusMatch = /^\s*STATUS:\s*(QUIET|BRIEFING)\s*$/im.exec(trimmed)
  if (!statusMatch) {
    return { shouldNotify: true, text: trimmed, skipReason: '', meta: 'unparsed' }
  }

  if (statusMatch[1] === 'QUIET') {
    const reasonMatch = /^\s*REASON:\s*(.+?)(?=\n|$)/im.exec(trimmed)
    return { shouldNotify: false, text: '', skipReason: 'quiet', meta: reasonMatch?.[1]?.trim() ?? '' }
  }

  const contentMatch = /^\s*CONTENT:\s*(.+)/ims.exec(trimmed)
  const content = contentMatch?.[1]?.trim() ?? trimmed
  return { shouldNotify: true, text: content, skipReason: '', meta: '' }
}

export interface ScribeOpts {
  config: SubAgentConfig
  connectorCenter: ConnectorCenter
  cronEngine: CronEngine
  agentCenter: AgentCenter
  registry: ListenerRegistry
}

export async function loadScribeConfig(): Promise<SubAgentConfig> {
  return readSubAgentConfig('scribe', DEFAULT_CONFIG)
}

export function createScribe(opts: ScribeOpts) {
  const factoryOpts: SubAgentOpts = {
    name: 'scribe',
    jobName: SCRIBE_JOB_NAME,
    emits: SCRIBE_EMITS,
    config: opts.config,
    connectorCenter: opts.connectorCenter,
    cronEngine: opts.cronEngine,
    agentCenter: opts.agentCenter,
    registry: opts.registry,
    sessionPreamble: 'You are operating as Scribe, a news intelligence sub-agent (session: scribe). Review history for context on past briefings to avoid repetition.',
    parseResponse: parseScribeResponse,
    makeDonePayload: (text, durationMs, delivered) => ({
      reply: text,
      durationMs,
      delivered,
    }),
    doneEvent: 'scribe.done',
    skipEvent: 'scribe.skip',
    errorEvent: 'scribe.error',
  }
  return createSubAgent(factoryOpts)
}

