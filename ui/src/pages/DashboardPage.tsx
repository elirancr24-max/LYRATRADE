import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import type { EventLogEntry, NewsArticle } from '../api/types'
import { PageHeader } from '../components/PageHeader'
import { SkeletonCard } from '../components/StateViews'
import { ROUTES } from '../App'

// ==================== Sub-agent metadata ====================

const SUB_AGENTS = [
  { name: 'Sentinel', icon: '👁', description: 'ניטור שוק' },
  { name: 'Scribe', icon: '📰', description: 'חדשות' },
  { name: 'Risk', icon: '🛡', description: 'סיכונים' },
  { name: 'Quant', icon: '📊', description: 'טכני' },
  { name: 'Autopilot', icon: '🤖', description: 'אסטרטגיה' },
]

// ==================== Hooks ====================

function useEquity() {
  const [data, setData] = useState<{ totalEquity: string; accounts: Array<{ id: string; label: string; equity: string; cash: string }> } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api.trading.equity()
      .then((d) => { if (!cancelled) setData(d) })
      .catch(() => { if (!cancelled) setData(null) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  return { data, loading }
}

function useRecentEvents() {
  const [entries, setEntries] = useState<EventLogEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api.events.recent({ limit: 8 })
      .then((r) => { if (!cancelled) setEntries(r.entries) })
      .catch(() => { if (!cancelled) setEntries([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  return { entries, loading }
}

function useTopNews() {
  const [items, setItems] = useState<NewsArticle[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api.news.list({ lookback: '2h', limit: 5 })
      .then((r) => { if (!cancelled) setItems(r.items) })
      .catch(() => { if (!cancelled) setItems([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  return { items, loading }
}

// ==================== Helpers ====================

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  if (diff < 60000) return 'עכשיו'
  const m = Math.floor(diff / 60000)
  if (m < 60) return `לפני ${m}ד׳`
  const h = Math.floor(m / 60)
  if (h < 24) return `לפני ${h}ש׳`
  return `לפני ${Math.floor(h / 24)} ימים`
}

function tsToIso(ts: number) {
  return new Date(ts).toISOString()
}

function eventLabel(type: string) {
  const map: Record<string, string> = {
    'heartbeat.done': 'פעימה נשלחה',
    'heartbeat.skip': 'פעימה דולגה',
    'heartbeat.error': 'שגיאת פעימה',
    'sentinel.done': 'התרעת שוק',
    'scribe.done': 'בריפינג חדשות',
    'risk.done': 'התרעת סיכון',
    'quant.done': 'אות טכני',
    'autopilot.done': 'פעולת אוטופיילוט',
    'cron.done': 'משימה הושלמה',
    'cron.error': 'שגיאת משימה',
    'task.done': 'משימה הושלמה',
  }
  return map[type] ?? type
}

function eventColor(type: string) {
  if (type.endsWith('.error')) return 'text-red bg-red/10'
  if (type.endsWith('.done')) return 'text-green bg-green/10'
  if (type.endsWith('.skip')) return 'text-text-muted bg-bg-tertiary'
  return 'text-accent bg-accent/10'
}

// ==================== Sub-components ====================

function SubAgentCard({ agent }: { agent: typeof SUB_AGENTS[0] }) {
  return (
    <div className="flex flex-col items-center gap-2 p-3 rounded-xl bg-bg-secondary border border-border/50 hover:border-accent/30 transition-colors text-center">
      <span className="text-2xl">{agent.icon}</span>
      <div>
        <p className="text-[12px] font-semibold text-text">{agent.name}</p>
        <p className="text-[10px] text-text-muted">{agent.description}</p>
      </div>
      <span className="w-1.5 h-1.5 rounded-full bg-border" title="לא פעיל" />
    </div>
  )
}

function AccountRow({ label, equity, cash }: { label: string; equity: string; cash: string }) {
  const eq = parseFloat(equity)
  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-border/30 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-medium text-text truncate">{label}</p>
        <p className="text-[11px] text-text-muted">מזומן: ${parseFloat(cash).toLocaleString('he-IL', { maximumFractionDigits: 0 })}</p>
      </div>
      <p className="text-[14px] font-semibold tabular-nums text-text">
        ${isNaN(eq) ? '—' : eq.toLocaleString('he-IL', { maximumFractionDigits: 0 })}
      </p>
    </div>
  )
}

// ==================== Page ====================

export function DashboardPage() {
  const navigate = useNavigate()
  const { data: equity, loading: loadingEquity } = useEquity()
  const { entries, loading: loadingEvents } = useRecentEvents()
  const { items: news, loading: loadingNews } = useTopNews()

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader
        title="לוח בקרה"
        description="סקירת תיק, סוכנים ואירועים אחרונים."
      />

      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-5">
        <div className="max-w-[1080px] mx-auto space-y-6">

          {/* Total NAV hero */}
          <div className="p-5 rounded-xl bg-gradient-to-br from-bg-secondary to-bg border border-border/60 shadow-[0_0_0_1px_rgba(255,255,255,0.03)]">
            <p className="text-[11px] text-text-muted uppercase tracking-widest mb-1">שווי תיק כולל</p>
            {loadingEquity ? (
              <div className="skeleton w-48 h-9 mt-1" />
            ) : (
              <p className="text-[38px] font-semibold tabular-nums text-text leading-none" style={{ fontFamily: 'var(--font-display)' }}>
                {equity ? `$${parseFloat(equity.totalEquity).toLocaleString('he-IL', { maximumFractionDigits: 0 })}` : '—'}
              </p>
            )}
          </div>

          {/* Sub-agents strip */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[12px] font-semibold text-text-muted uppercase tracking-widest">תת-סוכנים</h2>
              <button onClick={() => navigate(ROUTES.automation)} className="text-[11px] text-accent hover:underline">הפעל ←</button>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {SUB_AGENTS.map((a) => <SubAgentCard key={a.name} agent={a} />)}
            </div>
          </section>

          {/* Main grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

            {/* Accounts */}
            <div className="lg:col-span-1">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[12px] font-semibold text-text-muted uppercase tracking-widest">חשבונות</h2>
                <button onClick={() => navigate(ROUTES.trading)} className="text-[11px] text-accent hover:underline">נהל ←</button>
              </div>
              <div className="bg-bg-secondary border border-border/50 rounded-xl overflow-hidden">
                {loadingEquity ? (
                  <div className="p-4"><SkeletonCard rows={2} /></div>
                ) : !equity || equity.accounts.length === 0 ? (
                  <p className="p-4 text-[13px] text-text-muted">אין חשבונות.</p>
                ) : equity.accounts.map((a) => (
                  <AccountRow key={a.id} label={a.label} equity={a.equity} cash={a.cash} />
                ))}
              </div>
            </div>

            {/* Recent Events */}
            <div className="lg:col-span-1">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[12px] font-semibold text-text-muted uppercase tracking-widest">אירועים</h2>
                <button onClick={() => navigate(ROUTES.logs)} className="text-[11px] text-accent hover:underline">כולם ←</button>
              </div>
              <div className="bg-bg-secondary border border-border/50 rounded-xl divide-y divide-border/30">
                {loadingEvents ? (
                  <div className="p-4"><SkeletonCard rows={4} /></div>
                ) : entries.length === 0 ? (
                  <p className="p-4 text-[13px] text-text-muted">אין אירועים.</p>
                ) : entries.slice(0, 6).map((ev) => (
                  <div key={ev.seq} className="flex items-center gap-2 px-3 py-2">
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${eventColor(ev.type)}`}>{eventLabel(ev.type)}</span>
                    <span className="text-[11px] text-text-muted/60 shrink-0 ms-auto">{timeAgo(tsToIso(ev.ts))}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top News */}
            <div className="lg:col-span-1">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[12px] font-semibold text-text-muted uppercase tracking-widest">חדשות</h2>
                <button onClick={() => navigate(ROUTES.news)} className="text-[11px] text-accent hover:underline">כולם ←</button>
              </div>
              <div className="bg-bg-secondary border border-border/50 rounded-xl divide-y divide-border/30">
                {loadingNews ? (
                  <div className="p-4"><SkeletonCard rows={4} /></div>
                ) : news.length === 0 ? (
                  <p className="p-4 text-[13px] text-text-muted">אין חדשות. הגדר פידי RSS.</p>
                ) : news.map((item, i) => (
                  <div key={i} className="px-3 py-2.5">
                    <p className="text-[12px] text-text leading-snug line-clamp-2">{item.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-accent/70">{item.source ?? '—'}</span>
                      <span className="text-[10px] text-text-muted/50">{timeAgo(item.time)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  )
}
