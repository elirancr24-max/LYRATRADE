import { useState, useEffect } from 'react'

interface TickerItem {
  symbol: string
  price: number | null
  change: number | null
  currency: string
}

interface TickerResponse {
  items: TickerItem[]
  updatedAt: string
}

function useTicker(intervalMs = 15000) {
  const [items, setItems] = useState<TickerItem[]>([])
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    const fetch_ = async () => {
      try {
        const res = await fetch('/api/market/ticker', { cache: 'no-store' })
        if (!res.ok) { setError(true); return }
        const data: TickerResponse = await res.json()
        if (!cancelled) { setItems(data.items); setError(false) }
      } catch {
        if (!cancelled) setError(true)
      }
    }
    fetch_()
    const id = setInterval(fetch_, intervalMs)
    return () => { cancelled = true; clearInterval(id) }
  }, [intervalMs])

  return { items, error }
}

function fmt(price: number | null, currency: string) {
  if (price == null) return '—'
  if (currency === 'USD' || !currency) {
    return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: price > 100 ? 0 : 4 })}`
  }
  return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
}

export function LiveTicker() {
  const { items, error } = useTicker()

  if (error || items.length === 0) return null

  return (
    <div className="shrink-0 border-b border-border/40 bg-bg-secondary/60 backdrop-blur-sm px-4 overflow-hidden">
      <div className="flex items-center gap-5 h-8 overflow-x-auto scrollbar-none">
        {items.map((item) => {
          const isPos = (item.change ?? 0) >= 0
          return (
            <div key={item.symbol} className="flex items-center gap-2 shrink-0 text-[11px] whitespace-nowrap">
              <span className="font-semibold text-text-muted uppercase">{item.symbol.replace('/USD', '')}</span>
              <span className="tabular-nums text-text">{fmt(item.price, item.currency)}</span>
              {item.change != null && (
                <span className={`tabular-nums ${isPos ? 'text-green' : 'text-red'}`}>
                  {isPos ? '+' : ''}{item.change.toFixed(2)}%
                </span>
              )}
            </div>
          )
        })}
        <span className="ms-auto text-[10px] text-text-muted/40 shrink-0">live</span>
      </div>
    </div>
  )
}
