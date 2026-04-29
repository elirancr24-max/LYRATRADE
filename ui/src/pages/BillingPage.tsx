import { useState, useEffect } from 'react'
import { fetchJson } from '../api/client.js'
import { useAuthContext } from '../contexts/AuthContext.js'

// ==================== Types ====================

interface BillingStatus {
  plan: 'free' | 'pro' | 'enterprise'
  messagesUsed: number
  messagesLimit: number
  subscriptionStatus: 'active' | 'past_due' | 'canceled' | 'trialing'
  trialEndsAt: string | null
}

// ==================== Plan definitions ====================

interface PlanDef {
  id: 'free' | 'pro' | 'enterprise'
  name: string
  price: string
  features: string[]
}

const PLANS: PlanDef[] = [
  {
    id: 'free',
    name: 'חינמי',
    price: '₪0/חודש',
    features: [
      '50 הודעות/יום',
      'חשבון ברוקר אחד',
      'Sub-channel אחד',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '₪79/חודש',
    features: [
      '1,000 הודעות/יום',
      '5 Cron jobs',
      '5 Sub-channels',
      'Push notifications',
      'Heartbeat',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: '₪299/חודש',
    features: [
      '10,000 הודעות/יום',
      '∞ הכל',
      'תמיכה עדיפה',
    ],
  },
]

// ==================== Sub-components ====================

function QuotaBar({ used, limit }: { used: number; limit: number }) {
  const isUnlimited = limit >= 999999
  const pct = isUnlimited ? 0 : Math.min(100, Math.round((used / limit) * 100))

  const barColor =
    pct > 80
      ? 'bg-red'
      : pct > 60
      ? 'bg-amber-400'
      : 'bg-green'

  return (
    <div className="bg-bg-secondary border border-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-text">שימוש בהודעות היום</span>
        <span className="text-sm text-text-muted">
          {isUnlimited ? (
            <span className="text-accent font-semibold">∞ ללא הגבלה</span>
          ) : (
            <span>
              <span className={pct > 80 ? 'text-red font-semibold' : pct > 60 ? 'text-amber-400 font-semibold' : 'text-green font-semibold'}>
                {used.toLocaleString()}
              </span>
              {' / '}
              {limit.toLocaleString()} הודעות היום
            </span>
          )}
        </span>
      </div>
      {!isUnlimited && (
        <div className="h-2 bg-bg-tertiary rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  )
}

function PlanCard({
  plan,
  isCurrent,
  onUpgrade,
  upgrading,
}: {
  plan: PlanDef
  isCurrent: boolean
  onUpgrade: (id: 'free' | 'pro' | 'enterprise') => void
  upgrading: boolean
}) {
  const badgeColor =
    plan.id === 'enterprise'
      ? 'text-purple-400 bg-purple-400/10'
      : plan.id === 'pro'
      ? 'text-blue-400 bg-blue-400/10'
      : 'text-text-muted bg-bg-tertiary'

  return (
    <div
      className={`flex flex-col bg-bg-secondary border rounded-xl p-6 transition-all ${
        isCurrent
          ? 'border-accent ring-2 ring-accent shadow-[0_0_16px_rgba(88,166,255,0.12)]'
          : 'border-border hover:border-border'
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-base font-semibold text-text">{plan.name}</h3>
        {isCurrent && (
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-accent/15 text-accent">
            פלאן נוכחי
          </span>
        )}
      </div>
      <p className={`text-lg font-bold mb-4 ${badgeColor.split(' ')[0]}`}>{plan.price}</p>
      <ul className="flex-1 flex flex-col gap-2 mb-6">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm text-text-muted">
            <svg
              className="shrink-0 mt-0.5 text-green"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {f}
          </li>
        ))}
      </ul>
      {isCurrent ? (
        <div className="text-center text-[13px] text-text-muted py-2 border border-border rounded-lg">
          פלאן פעיל
        </div>
      ) : (
        <button
          onClick={() => onUpgrade(plan.id)}
          disabled={upgrading}
          className="w-full py-2 px-4 rounded-lg bg-accent text-bg text-sm font-semibold hover:bg-accent/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {upgrading ? 'מעביר...' : 'שדרג'}
        </button>
      )}
    </div>
  )
}

// ==================== Main page ====================

export function BillingPage() {
  const { user } = useAuthContext()
  const [status, setStatus] = useState<BillingStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [upgrading, setUpgrading] = useState(false)
  const [portaling, setPortaling] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchJson<BillingStatus>('/api/billing/status')
      .then((data) => {
        if (!cancelled) {
          setStatus(data)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'שגיאה בטעינת נתוני החיוב')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleUpgrade = async (planId: 'free' | 'pro' | 'enterprise') => {
    setUpgrading(true)
    try {
      const res = await fetchJson<{ url: string }>('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ plan: planId }),
      })
      window.location.href = res.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה ביצירת checkout')
      setUpgrading(false)
    }
  }

  const handleManagePortal = async () => {
    setPortaling(true)
    try {
      const res = await fetchJson<{ url: string }>('/api/billing/portal', { method: 'POST' })
      window.location.href = res.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה בפתיחת פורטל ניהול')
      setPortaling(false)
    }
  }

  // ---- Plan badge ----
  const planBadgeColor =
    status?.plan === 'enterprise'
      ? 'text-purple-400 bg-purple-400/10 border-purple-400/20'
      : status?.plan === 'pro'
      ? 'text-blue-400 bg-blue-400/10 border-blue-400/20'
      : 'text-text-muted bg-bg-tertiary border-border'

  const planLabel =
    status?.plan === 'enterprise'
      ? 'Enterprise'
      : status?.plan === 'pro'
      ? 'Pro'
      : 'חינמי'

  const statusLabel: Record<BillingStatus['subscriptionStatus'], string> = {
    active: 'פעיל',
    past_due: 'תשלום נכשל',
    canceled: 'מבוטל',
    trialing: 'תקופת ניסיון',
  }

  // Days remaining in trial
  const trialDaysLeft =
    status?.trialEndsAt
      ? Math.max(0, Math.ceil((new Date(status.trialEndsAt).getTime() - Date.now()) / 86400000))
      : null

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-text mb-1">חיוב ומנוי</h1>
        <p className="text-sm text-text-muted">נהל את הפלאן, הקוטה, ופרטי התשלום שלך</p>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-20 text-text-muted">
          <svg className="animate-spin ml-2" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
          </svg>
          <span className="text-sm">טוען...</span>
        </div>
      )}

      {/* Inline error */}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-lg bg-red/10 border border-red/20 text-red text-sm">
          {error}
        </div>
      )}

      {!loading && status && (
        <div className="flex flex-col gap-6">
          {/* Past-due warning strip */}
          {status.subscriptionStatus === 'past_due' && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-red/10 border border-red/25 text-red text-sm font-medium">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              תשלום נכשל — עדכן פרטי תשלום
            </div>
          )}

          {/* Trial notice */}
          {status.subscriptionStatus === 'trialing' && trialDaysLeft !== null && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-amber-400/10 border border-amber-400/20 text-amber-400 text-sm font-medium">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              {trialDaysLeft === 0
                ? 'תקופת הניסיון מסתיימת היום'
                : `${trialDaysLeft} ימים נותרו בתקופת הניסיון`}
            </div>
          )}

          {/* Current plan banner */}
          <div className="bg-bg-secondary border border-border rounded-xl p-5 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <span className={`text-sm font-semibold px-3 py-1 rounded-full border ${planBadgeColor}`}>
                {planLabel}
              </span>
              <span className="text-sm text-text-muted">
                סטטוס:{' '}
                <span className={status.subscriptionStatus === 'past_due' ? 'text-red font-medium' : 'text-text font-medium'}>
                  {statusLabel[status.subscriptionStatus]}
                </span>
              </span>
            </div>
            {status.plan !== 'free' && (
              <button
                onClick={handleManagePortal}
                disabled={portaling}
                className="text-sm px-4 py-2 rounded-lg border border-border text-text-muted hover:text-text hover:bg-bg-tertiary/60 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {portaling ? 'פותח פורטל...' : 'נהל מנוי'}
              </button>
            )}
          </div>

          {/* Quota progress */}
          <QuotaBar used={status.messagesUsed} limit={status.messagesLimit} />

          {/* Plan cards */}
          <div>
            <h2 className="text-sm font-medium text-text-muted uppercase tracking-wide mb-3">פלאנים</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {PLANS.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  isCurrent={status.plan === plan.id}
                  onUpgrade={handleUpgrade}
                  upgrading={upgrading}
                />
              ))}
            </div>
          </div>

          {/* Account info footer */}
          {user && (
            <p className="text-xs text-text-muted text-center pb-2">
              מחובר כ-{user.email}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
