/**
 * Analysis Kit ג€” ח»ה¸€י‡ו–ו› ו­ט®¡ח®—ו·¥ו…·
 *
 * י€ט¿‡ asset ו‚ז•°ו÷וˆ†טµ„ה÷§ח±»וˆ«ן¼ˆequity/crypto/currencyן¼‰ן¼
 * ו…¬ו¼ט¯­ז³•ו®ו…¨ה¸€ז ·ן¼CLOSE('AAPL', '1d')ד€SMA(...)ד€RSI(...) ח­‰ד€‚
 * ז•°ז®ז‰י€ה» OpenBB API ז‹‰ו– OHLCVן¼ה¸ח¼“ו­˜ד€‚
 */

import { tool } from 'ai'
import { z } from 'zod'
import type { EquityClientLike, CryptoClientLike, CurrencyClientLike, CommodityClientLike } from '@/domain/market-data/client/types'
import { IndicatorCalculator } from '@/domain/analysis/indicator/calculator'
import type { IndicatorContext, OhlcvData, HistoricalDataResult, DataSourceMeta } from '@/domain/analysis/indicator/types'

/** ז ¹ז® interval ו†³ו®ז‹‰ו–ח„ז—¥ו†ו₪©ז•°ן¼ˆח÷¦ 1 ו€ו†—ה½™ן¼‰ */
function getCalendarDays(interval: string): number {
  const match = interval.match(/^(\d+)([dwhm])$/)
  if (!match) return 365 // fallback: 1 ו¹´

  const n = parseInt(match[1])
  const unit = match[2]

  switch (unit) {
    case 'd': return n * 730   // ז—¥ח÷¿ן¼2 ו¹´
    case 'w': return n * 1825  // ו‘¨ח÷¿ן¼5 ו¹´
    case 'h': return n * 90    // ו°ז—¶ח÷¿ן¼90 ו₪©
    case 'm': return n * 30    // וˆ†י’ח÷¿ן¼30 ו₪©
    default:  return 365
  }
}

function buildStartDate(interval: string): string {
  const calendarDays = getCalendarDays(interval)
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - calendarDays)
  return startDate.toISOString().slice(0, 10)
}

function buildContext(
  asset: 'equity' | 'crypto' | 'currency' | 'commodity',
  equityClient: EquityClientLike,
  cryptoClient: CryptoClientLike,
  currencyClient: CurrencyClientLike,
  commodityClient: CommodityClientLike,
): IndicatorContext {
  return {
    getHistoricalData: async (symbol, interval): Promise<HistoricalDataResult> => {
      const start_date = buildStartDate(interval)

      let raw: Array<Record<string, unknown>>
      switch (asset) {
        case 'equity':
          raw = await equityClient.getHistorical({ symbol, start_date, interval })
          break
        case 'crypto':
          raw = await cryptoClient.getHistorical({ symbol, start_date, interval })
          break
        case 'currency':
          raw = await currencyClient.getHistorical({ symbol, start_date, interval })
          break
        case 'commodity':
          raw = await commodityClient.getSpotPrices({ symbol, start_date })
          break
      }

      // Filter out bars with null OHLC (yfinance returns null for incomplete/missing data)
      const data = raw.filter(
        (d): d is Record<string, unknown> & OhlcvData =>
          d.close != null && d.open != null && d.high != null && d.low != null,
      ) as OhlcvData[]

      data.sort((a, b) => a.date.localeCompare(b.date))

      const meta: DataSourceMeta = {
        symbol,
        from: data.length > 0 ? data[0].date : '',
        to: data.length > 0 ? data[data.length - 1].date : '',
        bars: data.length,
      }

      return { data, meta }
    },
  }
}

export function createAnalysisTools(
  equityClient: EquityClientLike,
  cryptoClient: CryptoClientLike,
  currencyClient: CurrencyClientLike,
  commodityClient: CommodityClientLike,
) {
  return {
    calculateIndicator: tool({
      description: `Calculate technical indicators for any asset using formula expressions.

Asset classes: "equity" for stocks, "crypto" for cryptocurrencies, "currency" for forex pairs, "commodity" for commodities (use canonical names: gold, crude_oil, copper, etc.).

Data access (returns array ג€” use [-1] for latest value):
  CLOSE('AAPL', '1d'), HIGH, LOW, OPEN, VOLUME ג€” args: symbol, interval (e.g. '1d', '1w', '1h').
  CLOSE('AAPL', '1d')[-1] ג†’ latest close price as a single number.

Statistics (returns a single number ג€” do NOT use [-1]):
  SMA(data, period), EMA, STDEV, MAX, MIN, SUM, AVERAGE.

Technical (returns a single number or object ג€” do NOT use [-1]):
  RSI(data, 14) ג†’ number.  BBANDS(data, 20, 2) ג†’ {upper, middle, lower}.
  MACD(data, 12, 26, 9) ג†’ {macd, signal, histogram}.  ATR(highs, lows, closes, 14) ג†’ number.

Arithmetic: +, -, *, / operators between numbers. E.g. CLOSE(...)[-1] - SMA(..., 50).

Examples:
  SMA(CLOSE('AAPL', '1d'), 50)              ג†’ equity 50-day moving average
  RSI(CLOSE('BTCUSD', '1d'), 14)            ג†’ crypto RSI (single number, no [-1])
  CLOSE('EURUSD', '1d')[-1]                 ג†’ latest forex close (needs [-1])
  CLOSE('gold', '1d')[-1]                   ג†’ latest gold price (canonical name)

Returns { value, dataRange } where dataRange shows the actual date span of the data used.
Use marketSearchForResearch to find the correct symbol first.`,
      inputSchema: z.object({
        asset: z.enum(['equity', 'crypto', 'currency', 'commodity']).describe('Asset class'),
        formula: z.string().describe("Formula expression, e.g. SMA(CLOSE('AAPL', '1d'), 50)"),
        precision: z.number().int().min(0).max(10).optional().describe('Decimal places (default: 4)'),
      }),
      execute: async ({ asset, formula, precision }) => {
        const context = buildContext(asset, equityClient, cryptoClient, currencyClient, commodityClient)
        const calculator = new IndicatorCalculator(context)
        return await calculator.calculate(formula, precision)
      },
    }),
  }
}

