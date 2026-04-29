/**
 * Market data aggregation routes.
 *
 * `/api/market/*` is Alice's own namespace for cross-asset-class behaviour
 * that doesn't map 1:1 to an opentypebb fetcher ג€” currently just the
 * heuristic symbol search. Quote / historical / fundamentals remain on the
 * raw opentypebb passthrough at `/api/market-data-v1/*`.
 */

import { Hono } from 'hono'
import type { EngineContext } from '../../../core/types.js'
import { aggregateSymbolSearch } from '../../../domain/market-data/aggregate-search.js'

export function createMarketRoutes(ctx: EngineContext): Hono {
  const app = new Hono()

  app.get('/search', async (c) => {
    const query = c.req.query('query') ?? ''
    const limitRaw = c.req.query('limit')
    const limit = limitRaw ? Math.max(1, Math.min(100, Number(limitRaw) || 20)) : 20
    const results = await aggregateSymbolSearch(ctx.marketSearch, query, limit)
    return c.json({ results, count: results.length })
  })

  // Lightweight ticker endpoint ג€” returns latest quotes for a comma-separated symbol list.
  // Pairs come from engine.pairs config by default (e.g. BTC/USD, ETH/USD, SOL/USD).
  // Uses 2-day historical window to derive today's close + daily % change.
  app.get('/ticker', async (c) => {
    const rawSymbols = c.req.query('symbols')
    const pairs: string[] = rawSymbols
      ? rawSymbols.split(',').map((s) => s.trim()).filter(Boolean)
      : (ctx.config.engine.pairs ?? ['BTC/USD', 'ETH/USD', 'SOL/USD'])

    const today = new Date()
    const prior = new Date(today)
    prior.setDate(prior.getDate() - 3) // 3-day window handles weekends
    const startDate = prior.toISOString().slice(0, 10)

    const quotes = await Promise.allSettled(
      pairs.map(async (pair) => {
        const [base] = pair.split('/')
        try {
          const rows = await ctx.marketSearch.cryptoClient.getHistorical({
            symbol: `${base}-USD`,
            start_date: startDate,
          })
          if (!rows.length) return { symbol: pair, price: null, change: null, currency: 'USD' }
          const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date))
          const latest = sorted[sorted.length - 1]
          const prev = sorted.length > 1 ? sorted[sorted.length - 2] : null
          const price = latest.close ?? null
          const change = price != null && prev?.close != null
            ? Number((((price - prev.close) / prev.close) * 100).toFixed(2))
            : null
          return { symbol: pair, price, change, currency: 'USD' }
        } catch {
          return { symbol: pair, price: null, change: null, currency: 'USD' }
        }
      })
    )

    const items = quotes.map((r) => r.status === 'fulfilled' ? r.value : null).filter(Boolean)
    return c.json({ items, updatedAt: new Date().toISOString() })
  })

  return app
}

