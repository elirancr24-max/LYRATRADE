/**
 * Equity Symbol Index ג€” ז¬ו°ז­£וˆ™זח´¢
 *
 * ה¸÷ה÷†ט®© AI טƒ½ח”¨ז­£וˆ™/ו…³י”®ט¯זח´¢ equity symbolן¼זˆ‘ה»¬ו¨ו¯ו¨ז—¶ה» OpenBB API
 * ז‹‰ו–ו…¨י‡ symbol וˆ—ט¡¨ו¹¶ח¼“ו­˜וˆ° data/cache/equity/symbols.jsonד€‚
 * זח´¢ו¨ז¬ו°ו†…ו­˜ה¸­ט¿›ט¡ן¼ה¸ה¾טµ– API ח„זח´¢טƒ½ו›ד€‚
 *
 * ו½“ו‰ח¼“ו­˜ח„ז•°ז®ז÷ן¼ˆו…ט´¹ן¼ה¸י€ט¦ API keyן¼‰ן¼
 * - SEC (sec): ~10,000 ח¾ט‚¡ה¸ו¸‚ו…¬ו¸ן¼ז¥ט‡× SEC EDGAR
 * - TMX (tmx): ~3,600 ו ז‹¿ו₪§ה¸ו¸‚ו…¬ו¸ן¼ז¥ט‡×ו₪ה¼¦ו₪ה÷₪ז˜“ז‰€
 *
 * ז‰©ו±•ז–¹ז³•ן¼ו¨ SOURCES ז•°ח»„ה¸­ז·»ו ז–°ח„ provider ו³ו¯ד€‚
 * י€ט¦ API key ח„ providerן¼ˆintrinio, nasdaq, tradierן¼‰ז‚ז×ז¥ו…¥ד€‚
 */

import { readFile, writeFile, mkdir } from 'fs/promises'
import { resolve, dirname } from 'path'
import type { EquityClientLike } from '../client/types.js'

// ==================== Types ====================

export interface SymbolEntry {
  symbol: string
  name: string
  source: string  // ז¥ז÷ providerן¼ו¦‚ "sec"ד€"tmx"
  [key: string]: unknown
}

interface CacheEnvelope {
  cachedAt: string
  sources: string[]
  count: number
  entries: SymbolEntry[]
}

// ==================== Config ====================

/** ו…ט´¹ provider וˆ—ט¡¨ ג€” ז‰©ו±•ז—¶ו¨ט¿™י‡ו  */
const SOURCES = ['sec'] as const

const CACHE_FILE = resolve('data/cache/equity/symbols.json')
const CACHE_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours

// ==================== SymbolIndex ====================

export class SymbolIndex {
  private entries: SymbolEntry[] = []

  /** ח´¢ו¼•ו₪§ו° */
  get size(): number {
    return this.entries.length
  }

  /**
   * ו ט½½ symbol ח´¢ו¼•ד€‚
   *
   * ה¼˜ו…ˆה»ח£ח›˜ח¼“ו­˜ו ט½½ן¼ˆ<24hן¼‰ן¼ו¦וˆ™ה» OpenBB API ז‹‰ו–ו…¨י‡וˆ—ט¡¨ד€‚
   * API ו₪±ט´¥ז—¶י™ח÷§וˆ°ט¿‡זח¼“ו­˜ד€‚ו…¨יƒ¨ו₪±ט´¥וˆ™ה»¥ח©÷ח´¢ו¼•ו¯ו¨ן¼ˆה¸ה¸­ז–­ן¼‰ד€‚
   */
  async load(client: EquityClientLike): Promise<void> {
    // 1. ו°ט¯•ט¯»ח¼“ו­˜
    const cached = await this.readCache()
    if (cached && !this.isExpired(cached.cachedAt)) {
      this.entries = cached.entries
      console.log(`equity: loaded ${this.entries.length} symbols from cache (${cached.sources.join(', ')})`)
      return
    }

    // 2. ה» API ז‹‰ו–
    try {
      const entries = await this.fetchFromApi(client)
      this.entries = entries
      await this.writeCache(entries)
      console.log(`equity: fetched ${entries.length} symbols from API (${SOURCES.join(', ')})`)
      return
    } catch (err) {
      console.warn('equity: API fetch failed:', err)
    }

    // 3. י™ח÷§וˆ°ט¿‡זח¼“ו­˜
    if (cached) {
      this.entries = cached.entries
      console.warn(`equity: using expired cache (${cached.cachedAt}), ${this.entries.length} symbols`)
      return
    }

    // 4. ז— ח¼“ו­˜ו¯ח”¨
    console.warn('equity: no symbol data available, starting with empty index')
  }

  /**
   * ח”¨ז­£וˆ™ט¡¨ט¾¾ו¼זח´¢ symbol ו’ו…¬ו¸וח§°ד€‚
   *
   * - pattern ה½ה¸÷ RegExpן¼ˆcase-insensitiveן¼‰וז—¶ו¹י… symbol ו’ name
   * - ז­£וˆ™ח¼–ט¯‘ו₪±ט´¥ז—¶י™ח÷§ה¸÷ו­ה¸²ו¹י…
   */
  search(pattern: string, limit = 20): SymbolEntry[] {
    let test: (s: string) => boolean

    try {
      const re = new RegExp(pattern, 'i')
      test = (s) => re.test(s)
    } catch {
      // ז­£וˆ™ט¯­ז³•י”™ט¯¯ ג†’ י™ח÷§ה¸÷ case-insensitive ו­ה¸²ו¹י…
      const lower = pattern.toLowerCase()
      test = (s) => s.toLowerCase().includes(lower)
    }

    const results: SymbolEntry[] = []
    for (const entry of this.entries) {
      if (test(entry.symbol) || test(entry.name)) {
        results.push(entry)
        if (results.length >= limit) break
      }
    }
    return results
  }

  /** ח²¾ח¡®ו¹י… symbolן¼ˆcase-insensitiveן¼‰ */
  resolve(symbol: string): SymbolEntry | undefined {
    const upper = symbol.toUpperCase()
    return this.entries.find((e) => e.symbol.toUpperCase() === upper)
  }

  // ==================== Internal ====================

  private async fetchFromApi(client: EquityClientLike): Promise<SymbolEntry[]> {
    const allEntries: SymbolEntry[] = []
    const seen = new Set<string>()

    for (const source of SOURCES) {
      try {
        const results = await client.search({ query: '', provider: source })
        for (const r of results) {
          const symbol = (r as Record<string, unknown>).symbol as string | undefined
          if (symbol && !seen.has(symbol)) {
            seen.add(symbol)
            allEntries.push({
              ...(r as Record<string, unknown>),
              symbol,
              name: ((r as Record<string, unknown>).name as string) ?? '',
              source,
            })
          }
        }
        console.log(`equity: ${source} ג†’ ${results.length} symbols`)
      } catch (err) {
        console.warn(`equity: failed to fetch from ${source}:`, err)
      }
    }

    if (allEntries.length === 0) {
      throw new Error('All sources returned empty')
    }

    return allEntries
  }

  private async readCache(): Promise<CacheEnvelope | null> {
    try {
      const raw = await readFile(CACHE_FILE, 'utf-8')
      return JSON.parse(raw) as CacheEnvelope
    } catch {
      return null
    }
  }

  private async writeCache(entries: SymbolEntry[]): Promise<void> {
    try {
      await mkdir(dirname(CACHE_FILE), { recursive: true })
      const envelope: CacheEnvelope = {
        cachedAt: new Date().toISOString(),
        sources: [...SOURCES],
        count: entries.length,
        entries,
      }
      await writeFile(CACHE_FILE, JSON.stringify(envelope))
    } catch {
      // ח¼“ו­˜ו†™ו…¥ו₪±ט´¥ה¸ה¸­ז–­
    }
  }

  private isExpired(cachedAt: string): boolean {
    return Date.now() - new Date(cachedAt).getTime() > CACHE_TTL_MS
  }
}

