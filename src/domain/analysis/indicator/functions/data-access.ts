/**
 * Data access functions ג€” CLOSE, HIGH, LOW, OPEN, VOLUME
 *
 * ו…¬ו¼ט¯­ז³•ן¼CLOSE('AAPL', '1d')
 * - ח¬¬ה¸€ו‚ז•° symbol
 * - ח¬¬ה÷ו‚ז•° intervalן¼ˆK ח÷¿ו‘¨זן¼ו¦‚ '1d', '1w', '1h'ן¼‰
 *
 * ז•°ז®ז‹‰ו–י‡ח”± adapter ו±‚ז‰ interval ו†³ו®ן¼ו…¬ו¼ו±‚ה¸ו…³ו¿ƒד€‚
 */

import type { IndicatorContext, TrackedValues } from '../types'

export async function CLOSE(
  symbol: string,
  interval: string,
  context: IndicatorContext,
): Promise<TrackedValues> {
  const { data, meta } = await context.getHistoricalData(symbol, interval)
  return { values: data.map((d) => d.close), source: meta }
}

export async function HIGH(
  symbol: string,
  interval: string,
  context: IndicatorContext,
): Promise<TrackedValues> {
  const { data, meta } = await context.getHistoricalData(symbol, interval)
  return { values: data.map((d) => d.high), source: meta }
}

export async function LOW(
  symbol: string,
  interval: string,
  context: IndicatorContext,
): Promise<TrackedValues> {
  const { data, meta } = await context.getHistoricalData(symbol, interval)
  return { values: data.map((d) => d.low), source: meta }
}

export async function OPEN(
  symbol: string,
  interval: string,
  context: IndicatorContext,
): Promise<TrackedValues> {
  const { data, meta } = await context.getHistoricalData(symbol, interval)
  return { values: data.map((d) => d.open), source: meta }
}

export async function VOLUME(
  symbol: string,
  interval: string,
  context: IndicatorContext,
): Promise<TrackedValues> {
  const { data, meta } = await context.getHistoricalData(symbol, interval)
  return { values: data.map((d) => d.volume ?? 0), source: meta }
}

