/**
 * Indicator Calculator ג€” ח±»ו‹ו®ה¹‰
 *
 * י€ח”¨ OHLCV י‡ו–ו› ו­ט®¡ח®—ו™¨ן¼ז”¯ז equity / crypto / currency / commodityד€‚
 */

// ==================== Data ====================

/** י€ח”¨ OHLCV ז•°ז®ן¼equity/crypto/currency/commodity ו…±ח”¨ */
export interface OhlcvData {
  date: string
  open: number
  high: number
  low: number
  close: number
  volume: number | null
  [key: string]: unknown
}

/** ז•°ז®ז¥ז÷ו…ƒז•°ז® ג€” ה»ו®י™… bar ז•°ז®זו–ן¼ה¸ה÷÷י€  */
export interface DataSourceMeta {
  symbol: string
  from: string   // ח¬¬ה¸€ז ¹ bar ח„ date
  to: string     // ז€וה¸€ז ¹ bar ח„ date
  bars: number
}

/** getHistoricalData ח„ט¿”ו›ו€¼ ג€” OHLCV + ו…ƒז•°ז® */
export interface HistoricalDataResult {
  data: OhlcvData[]
  meta: DataSourceMeta
}

/** ו¸¦ז•°ז®ז¥ז÷ו…ƒז•°ז®ח„ז•°ו€¼ז•°ח»„ ג€” ה» data-access ו‡½ז•°ה¸€ט·¯ו†’ז³¡ */
export interface TrackedValues {
  values: number[]
  source: DataSourceMeta
}

/** ה» number[] זˆ– TrackedValues זו–ח÷¯ז•°ח»„ */
export function toValues(input: number[] | TrackedValues): number[] {
  return Array.isArray(input) ? input : input.values
}

// ==================== Context ====================

/** ז‡ז ‡ט®¡ח®—ה¸ה¸‹ז–‡ ג€” זה¾›ו†ו² OHLCV ז•°ז®ט·ו–טƒ½ו› */
export interface IndicatorContext {
  /**
   * ט·ו–ו†ו² OHLCV ז•°ז®
   * @param symbol - טµ„ה÷§ symbolן¼ו¦‚ "AAPL"ד€"BTCUSD"ד€"EURUSD"
   * @param interval - K ח÷¿ו‘¨זן¼ו¦‚ "1d", "1w", "1h"
   */
  getHistoricalData: (symbol: string, interval: string) => Promise<HistoricalDataResult>
}

// ==================== AST ====================

export type CalculationResult = number | number[] | string | Record<string, number> | TrackedValues

export type ASTNode =
  | NumberNode
  | StringNode
  | ArrayNode
  | FunctionNode
  | BinaryOpNode
  | ArrayAccessNode

export interface NumberNode {
  type: 'number'
  value: number
}

export interface StringNode {
  type: 'string'
  value: string
}

export interface ArrayNode {
  type: 'array'
  value: number[]
}

export interface FunctionNode {
  type: 'function'
  name: string
  args: ASTNode[]
}

export interface BinaryOpNode {
  type: 'binaryOp'
  operator: '+' | '-' | '*' | '/'
  left: ASTNode
  right: ASTNode
}

export interface ArrayAccessNode {
  type: 'arrayAccess'
  array: ASTNode
  index: ASTNode
}

