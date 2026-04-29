import { useEffect, useState } from 'react'
import { fetchJson } from '../api/client'
import { useAuthContext } from '../contexts/AuthContext'

interface AdminMetrics {
  totalUsers: number
  freeUsers: number
  proUsers: number
  enterpriseUsers: number
  activeSubscriptions: number
}

interface AdminUser {
  user_id: string
  plan: string
  subscription_status: string
  messages_used_today: number
  updated_at: string | null
}

interface UsersResponse {
  users: AdminUser[]
  total: number
  page: number
  pageSize: number
}

const PLAN_COLORS: Record<string, string> = {
  free: 'text-text-muted bg-bg-tertiary',
  pro: 'text-blue-400 bg-blue-400/10',
  enterprise: 'text-purple-400 bg-purple-400/10',
}

const STATUS_COLORS: Record<string, string> = {
  active: 'text-green bg-green/10',
  trialing: 'text-blue-400 bg-blue-400/10',
  past_due: 'text-amber-400 bg-amber-400/10',
  canceled: 'text-text-muted bg-bg-tertiary',
}

export function AdminPage() {
  const { user } = useAuthContext()
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [planFilter, setPlanFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [roleOverride, setRoleOverride] = useState<{ userId: string; plan: string } | null>(null)

  useEffect(() => {
    fetchJson<AdminMetrics>('/api/admin/metrics')
      .then(setMetrics)
      .catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), pageSize: '50' })
    if (planFilter) params.set('plan', planFilter)
    fetchJson<UsersResponse>(`/api/admin/users?${params}`)
      .then((r) => { setUsers(r.users); setTotal(r.total) })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [page, planFilter])

  const handleRoleChange = async (userId: string, plan: string) => {
    try {
      await fetchJson(`/api/admin/users/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ plan }),
      })
      setUsers((prev) => prev.map((u) => u.user_id === userId ? { ...u, plan } : u))
      setRoleOverride(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  if (user?.role !== 'admin') {
    return (
      <div className="flex-1 flex items-center justify-center text-text-muted">
        אין לך הרשאות גישה לדף זה.
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      <h1 className="text-xl font-semibold text-text">לוח בקרה — Admin</h1>

      {error && (
        <div className="rounded-lg bg-red/10 border border-red/20 px-4 py-3 text-sm text-red">
          {error}
        </div>
      )}

      {/* Metric cards */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'סה״כ משתמשים', value: metrics.totalUsers },
            { label: 'חינמי', value: metrics.freeUsers },
            { label: 'Pro', value: metrics.proUsers },
            { label: 'Enterprise', value: metrics.enterpriseUsers },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl bg-bg-secondary border border-border p-4">
              <p className="text-[11px] text-text-muted uppercase tracking-wide mb-1">{label}</p>
              <p className="text-2xl font-semibold text-text">{value.toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}

      {/* Users table */}
      <div className="rounded-xl bg-bg-secondary border border-border overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border gap-3">
          <h2 className="text-sm font-medium text-text">משתמשים ({total.toLocaleString()})</h2>
          <select
            value={planFilter}
            onChange={(e) => { setPlanFilter(e.target.value); setPage(1) }}
            className="text-[12px] bg-bg border border-border rounded px-2 py-1 text-text-muted"
          >
            <option value="">כל התכניות</option>
            <option value="free">חינמי</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] text-text-muted uppercase tracking-wide">
                <th className="px-4 py-2 text-right font-medium">User ID</th>
                <th className="px-4 py-2 text-right font-medium">תכנית</th>
                <th className="px-4 py-2 text-right font-medium">סטטוס</th>
                <th className="px-4 py-2 text-right font-medium">הודעות היום</th>
                <th className="px-4 py-2 text-right font-medium">עדכון אחרון</th>
                <th className="px-4 py-2 text-right font-medium">פעולה</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-text-muted text-sm">
                    טוען…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-text-muted text-sm">
                    לא נמצאו משתמשים
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.user_id} className="border-b border-border/50 hover:bg-bg-tertiary/30 transition-colors">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-text-muted">
                      {u.user_id.slice(0, 8)}…
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-block text-[11px] px-2 py-0.5 rounded font-medium ${PLAN_COLORS[u.plan] ?? PLAN_COLORS.free}`}>
                        {u.plan}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-block text-[11px] px-2 py-0.5 rounded font-medium ${STATUS_COLORS[u.subscription_status] ?? STATUS_COLORS.canceled}`}>
                        {u.subscription_status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-text-muted text-[12px]">
                      {u.messages_used_today ?? 0}
                    </td>
                    <td className="px-4 py-2.5 text-text-muted text-[11px]">
                      {u.updated_at ? new Date(u.updated_at).toLocaleDateString('he-IL') : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      {roleOverride?.userId === u.user_id ? (
                        <div className="flex items-center gap-1">
                          <select
                            defaultValue={u.plan}
                            onChange={(e) => setRoleOverride({ userId: u.user_id, plan: e.target.value })}
                            className="text-[11px] bg-bg border border-border rounded px-1 py-0.5 text-text"
                          >
                            <option value="free">free</option>
                            <option value="pro">pro</option>
                            <option value="enterprise">enterprise</option>
                          </select>
                          <button
                            onClick={() => handleRoleChange(u.user_id, roleOverride.plan || u.plan)}
                            className="text-[11px] px-2 py-0.5 bg-accent/10 text-accent rounded hover:bg-accent/20 transition-colors"
                          >
                            שמור
                          </button>
                          <button
                            onClick={() => setRoleOverride(null)}
                            className="text-[11px] px-1.5 py-0.5 text-text-muted hover:text-text rounded transition-colors"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setRoleOverride({ userId: u.user_id, plan: u.plan })}
                          className="text-[11px] px-2 py-0.5 text-text-muted hover:text-accent hover:bg-accent/10 rounded transition-colors"
                        >
                          שנה תכנית
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > 50 && (
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-border">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="text-[12px] px-3 py-1 rounded border border-border text-text-muted disabled:opacity-40 hover:border-accent/40 hover:text-accent transition-colors"
            >
              הקודם
            </button>
            <span className="text-[12px] text-text-muted">
              עמוד {page} מתוך {Math.ceil(total / 50)}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page * 50 >= total}
              className="text-[12px] px-3 py-1 rounded border border-border text-text-muted disabled:opacity-40 hover:border-accent/40 hover:text-accent transition-colors"
            >
              הבא
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
