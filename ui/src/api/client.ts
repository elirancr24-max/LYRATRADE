/**
 * HTTP client for the LyraTrade API.
 *
 * Token lifecycle:
 *   - setAccessToken(token) — called by useAuth whenever the session changes.
 *   - setOnRefresh(fn)      — called once by useAuth to register the refresh callback.
 *   - fetchJson             — automatically adds the Authorization header and
 *                             retries once after a successful token refresh on 401.
 */

/** Shared Content-Type header for JSON bodies. */
export const headers = { 'Content-Type': 'application/json' }

// ==================== Quota warning ====================

let _onQuotaWarning: ((warning: boolean) => void) | null = null

/** Register a callback invoked whenever X-Quota-Warning changes. */
export function setOnQuotaWarning(fn: (warning: boolean) => void): void {
  _onQuotaWarning = fn
}

// ==================== Token management ====================

let _accessToken: string | null = null
let _onRefresh: (() => Promise<string | null>) | null = null

/** Called by useAuth whenever the access token changes (login / refresh / logout). */
export function setAccessToken(token: string | null): void {
  _accessToken = token
}

/**
 * Called once by useAuth to register a refresh callback.
 * fetchJson will invoke this on 401, then retry the original request.
 */
export function setOnRefresh(fn: () => Promise<string | null>): void {
  _onRefresh = fn
}

// ==================== Fetch helper ====================

/** Fetch helper that throws on non-OK responses, with auth header injection and 401 retry. */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const makeHeaders = (token: string | null) => ({
    ...headers,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(init?.headers ?? {}),
  })

  const res = await fetch(url, { ...init, headers: makeHeaders(_accessToken) })

  if (res.headers.get('X-Quota-Warning') === 'true') {
    _onQuotaWarning?.(true)
  }

  if (res.status === 401 && _onRefresh) {
    const newToken = await _onRefresh()
    if (newToken) {
      _accessToken = newToken
      const retry = await fetch(url, { ...init, headers: makeHeaders(newToken) })
      if (retry.ok) return retry.json() as Promise<T>
      if (retry.status !== 401) {
        const err = await retry.json().catch(() => ({ error: retry.statusText }))
        throw new Error((err as { error?: string }).error || retry.statusText)
      }
    }
    // Refresh failed or retry still 401 — redirect to login.
    window.location.href = '/login'
    throw new Error('Session expired')
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error((err as { error?: string }).error || res.statusText)
  }
  return res.json() as Promise<T>
}
