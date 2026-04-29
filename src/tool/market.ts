/**
 * Market Search AI Tool
 *
 * marketSearchForResearch:
 *   ח»ה¸€ח„ו¸‚ו÷ז•°ז® symbol זח´¢ו…¥ו£ן¼ט·¨ equity / crypto / currency / commodity ו››ה¸×טµ„ה÷§ח±»וˆ«ד€‚
 *   ו®י™…טוˆי€»ט¾‘ה½ה÷ domain/market-data/aggregate-searchן¼HTTP ו±‚ן¼ˆ/api/market/searchן¼‰
 *   ה¹ו₪ח”¨וה¸€ה¸×ו‡½ז•°ג€”ג€”AI ה¸ UI ח‹וˆ°ח„ז˜¯וה¸€ה»½ח»“זד€‚
 */

import { tool } from 'ai'
import { z } from 'zod'
import {
  aggregateSymbolSearch,
  type MarketSearchDeps,
} from '@/domain/market-data/aggregate-search.js'

export function createMarketSearchTools(deps: MarketSearchDeps) {
  return {
    marketSearchForResearch: tool({
      description: `Search for symbols across all asset classes (equities, crypto, currencies, commodities) for market data research.

Returns matching symbols with assetClass attribution ("equity", "crypto", "currency", or "commodity").
Equity results come from SEC/TMX listings (~13k US/CA stocks); crypto and currency results
come from Yahoo Finance fuzzy search; commodity results come from a canonical catalog (~25 items).
Currency results are filtered to XXXUSD pairs only.

For commodities, use the canonical id (e.g. "gold", "crude_oil", "copper") with calculateIndicator
and other tools ג€” provider-specific tickers (GC=F, GCUSD) are resolved automatically.

If unsure about the symbol, use this to find the correct one for market data tools
(equityGetProfile, equityGetFinancials, calculateIndicator, etc.).
This is NOT for trading ג€” use searchContracts to find broker-tradeable contracts.`,
      inputSchema: z.object({
        query: z.string().describe('Keyword to search, e.g. "AAPL", "bitcoin", "EUR"'),
        limit: z.number().int().positive().optional().describe('Max results per asset class (default: 20)'),
      }),
      execute: async ({ query, limit }) => {
        const results = await aggregateSymbolSearch(deps, query, limit ?? 20)
        if (results.length === 0) {
          return { results: [], message: `No symbols matching "${query}". Try a different keyword.` }
        }
        return { results, count: results.length }
      },
    }),
  }
}

