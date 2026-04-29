import { Hono, type Context } from 'hono'
import { cors } from 'hono/cors'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { resolve } from 'node:path'
import type { Plugin, EngineContext } from '../../core/types.js'
import type { ProducerHandle } from '../../core/producer.js'
import { SessionStore } from '../../core/session.js'
import { WebConnector } from './web-connector.js'
import { readWebSubchannels } from '../../core/config.js'
import { createChatRoutes, createMediaRoutes, type SSEClient } from './routes/chat.js'
import { createChannelsRoutes } from './routes/channels.js'
import { createConfigRoutes, createMarketDataRoutes } from './routes/config.js'
import { createEventsRoutes } from './routes/events.js'
import { createTopologyRoutes } from './routes/topology.js'
import { createCronRoutes } from './routes/cron.js'
import { createHeartbeatRoutes } from './routes/heartbeat.js'
import { createDiaryRoutes } from './routes/diary.js'
import { createBrainRoutes } from './routes/brain.js'
import { createTradingRoutes } from './routes/trading.js'
import { createTradingConfigRoutes } from './routes/trading-config.js'
import { createDevRoutes } from './routes/dev.js'
import { createToolsRoutes } from './routes/tools.js'
import { createAgentStatusRoutes } from './routes/agent-status.js'
import { createPersonaRoutes } from './routes/persona.js'
import { createNewsRoutes } from './routes/news.js'
import { createMarketRoutes } from './routes/market.js'
import { mountOpenTypeBB } from '../../server/opentypebb.js'
import { buildSDKCredentials } from '../../domain/market-data/credential-map.js'
import { requireAuth } from './middleware/auth.js'
import { rateLimitChat } from './middleware/rate-limit.js'
import { createAuthRoutes } from './routes/auth.js'
import { createBillingRoutes, createBillingWebhookRoutes } from './routes/billing.js'
import { createAdminRoutes } from './routes/admin.js'
import { createNotificationsRoutes } from './routes/notifications.js'
import { env } from '../../core/env.js'

export interface WebConfig {
  port: number
}

export class WebPlugin implements Plugin {
  name = 'web'
  private server: ReturnType<typeof serve> | null = null
  /** SSE clients grouped by channel ID. Default channel: 'default'. */
  private sseByChannel = new Map<string, Map<string, SSEClient>>()
  private unregisterConnector?: () => void
  private ingestProducer?: ProducerHandle<readonly ['task.requested']>

  constructor(private config: WebConfig) {}

  async start(ctx: EngineContext) {
    // Load sub-channel definitions
    const subChannels = await readWebSubchannels()

    // Initialize sessions for the default channel and all sub-channels
    const sessions = new Map<string, SessionStore>()

    const defaultSession = new SessionStore('web/default')
    await defaultSession.restore()
    sessions.set('default', defaultSession)

    for (const ch of subChannels) {
      const session = new SessionStore(`web/${ch.id}`)
      await session.restore()
      sessions.set(ch.id, session)
    }

    // Initialize SSE map for known channels (entries are created lazily too)
    this.sseByChannel.set('default', new Map())
    for (const ch of subChannels) {
      this.sseByChannel.set(ch.id, new Map())
    }

    const app = new Hono()

    app.onError((err: Error, c: Context) => {
      if (err instanceof SyntaxError) {
        return c.json({ error: 'Invalid JSON' }, 400)
      }
      console.error('web: unhandled error:', err)
      return c.json({ error: err.message }, 500)
    })

    // CORS: allow localhost for dev + the production app domain when configured.
    // In supabase mode auth provides the security boundary, so CORS can open
    // beyond localhost. In file mode we remain localhost-only.
    const APP_ORIGIN = process.env.APP_ORIGIN // e.g. https://app.lyratrade.com
    app.use('/api/*', cors({
      origin: (origin) => {
        if (!origin) return origin
        try {
          const u = new URL(origin)
          const isLocal = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]'
          const isProd = APP_ORIGIN && origin === APP_ORIGIN
          return (isLocal || isProd) ? origin : null
        } catch { return null }
      },
      credentials: true,
    }))

    // Auth: public routes first (no token required), then require JWT for all
    // /api/* routes. /api/events/ingest keeps its own webhook bearer token auth.
    // Stripe webhook must bypass JWT ג€” register before requireAuth.
    app.route('/api/auth', createAuthRoutes())
    app.route('/api/billing/webhook', createBillingWebhookRoutes())
    app.use('/api/*', requireAuth)

    // ==================== Producers ====================
    // Chat message.received/sent events go through ConnectorCenter's shared
    // `connectors` producer ג€” see `ctx.connectorCenter.emitMessage*`.
    //
    // webhook-ingest: POST /api/events/ingest ג€” enumerates its concrete emits so
    // each external type shows up on the Flow graph as a real injection edge.
    // Extend this tuple when adding new `external: true` event types.
    this.ingestProducer = ctx.listenerRegistry.declareProducer({
      name: 'webhook-ingest',
      emits: ['task.requested'] as const,
    })

    // Rate limiting: only on the chat message endpoint.
    app.use('/api/chat', rateLimitChat)

    // ==================== Mount route modules ====================
    app.route('/api/chat', createChatRoutes({ ctx, sessions, sseByChannel: this.sseByChannel }))
    app.route('/api/channels', createChannelsRoutes({ sessions, sseByChannel: this.sseByChannel }))
    app.route('/api/media', createMediaRoutes())
    app.route('/api/config', createConfigRoutes({
      ctx,
      onConnectorsChange: async () => { await ctx.reconnectConnectors() },
    }))
    app.route('/api/market-data', createMarketDataRoutes(ctx))
    app.route('/api/events', createEventsRoutes({ ctx, ingestProducer: this.ingestProducer }))
    app.route('/api/topology', createTopologyRoutes(ctx))
    app.route('/api/cron', createCronRoutes(ctx))
    app.route('/api/heartbeat', createHeartbeatRoutes(ctx))
    app.route('/api/diary', createDiaryRoutes(ctx))
    app.route('/api/brain', createBrainRoutes())
    app.route('/api/trading/config', createTradingConfigRoutes(ctx))
    app.route('/api/trading', createTradingRoutes(ctx))
    app.route('/api/dev', createDevRoutes(ctx.connectorCenter))
    app.route('/api/tools', createToolsRoutes(ctx.toolCenter))
    app.route('/api/agent-status', createAgentStatusRoutes(ctx))
    app.route('/api/news', createNewsRoutes(ctx))
    app.route('/api/market', createMarketRoutes(ctx))
    app.route('/api/persona', createPersonaRoutes())
    app.route('/api/billing', createBillingRoutes())
    app.route('/api/admin', createAdminRoutes())
    app.route('/api/notifications', createNotificationsRoutes())

    // ==================== Mount opentypebb (market data HTTP) ====================
    // opentypebb is Alice's first-class market-data package; its router is
    // merged into this app so UI and external consumers hit a single port.
    mountOpenTypeBB(app, ctx.bbEngine, {
      basePath: '/api/market-data-v1',
      // Read config lazily so UI edits to marketData.providerKeys /
      // marketData.providers take effect on the next request ג€” no remount
      // needed. Requires the config-write route to refresh ctx.config.
      defaultCredentials: () => buildSDKCredentials(ctx.config.marketData.providerKeys),
      defaultProviders: () => ctx.config.marketData.providers,
    })

    // ==================== Serve UI (Vite build output) ====================
    const uiRoot = resolve('dist/ui')
    app.use('/*', serveStatic({ root: uiRoot }))
    app.get('*', serveStatic({ root: uiRoot, path: 'index.html' }))

    // ==================== Connector registration ====================
    // The web connector only targets the main 'default' channel (heartbeat/cron notifications).
    this.unregisterConnector = ctx.connectorCenter.register(
      new WebConnector(this.sseByChannel, defaultSession),
    )

    // ==================== Start server ====================
    // Bind to loopback only (127.0.0.1) ג€” the API has no auth on most routes
    // and exposes the AI brain + trading state. Override with WEB_BIND_HOST=0.0.0.0
    // if you intentionally want LAN access (and add auth first).
    const hostname = process.env.WEB_BIND_HOST || '127.0.0.1'
    this.server = serve({ fetch: app.fetch, port: this.config.port, hostname }, (info: { port: number }) => {
      console.log(`web plugin listening on http://${hostname}:${info.port}`)
    })
  }

  async stop() {
    this.sseByChannel.clear()
    this.unregisterConnector?.()
    this.ingestProducer?.dispose()
    this.ingestProducer = undefined
    this.server?.close()
  }
}

