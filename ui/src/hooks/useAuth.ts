/**
 * useAuth — Supabase Auth hook for the LyraTrade UI.
 *
 * In file mode (VITE_STORAGE_BACKEND=file or env var absent):
 *   - No Supabase client is created.
 *   - Returns a mock authenticated user (admin) so all pages render normally.
 *
 * In supabase mode (VITE_STORAGE_BACKEND=supabase):
 *   - Manages real Supabase session, access + refresh tokens.
 *   - Access token stored in memory (not localStorage) for security.
 *   - Refresh token stored in a variable; expiry handled by Supabase client.
 */

import { useState, useEffect, useCallback } from 'react'
import { createClient, type SupabaseClient, type Session } from '@supabase/supabase-js'
import { setAccessToken as setClientToken, setOnRefresh } from '../api/client'

// ==================== Types ====================

export interface AuthUser {
  id: string
  email: string
  role: 'free' | 'pro' | 'enterprise' | 'admin'
  name?: string | null
  timezone: string
  preferredCurrency: string
  tradingExperience: 'beginner' | 'intermediate' | 'advanced'
  onboardingCompleted: boolean
  hasPersonalKey: boolean
}

export interface AuthState {
  user: AuthUser | null
  loading: boolean
  accessToken: string | null
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, name?: string, referralCode?: string) => Promise<void>
  sendMagicLink: (email: string) => Promise<void>
  signOut: () => Promise<void>
  refreshSession: () => Promise<string | null>
  updateProfile: (fields: Partial<Omit<AuthUser, 'id' | 'email' | 'role'>>) => Promise<void>
}

// ==================== File mode (dev / self-hosted) ====================

const FILE_MODE_USER: AuthUser = {
  id: 'local',
  email: 'local@localhost',
  role: 'admin',
  name: null,
  timezone: 'UTC',
  preferredCurrency: 'USD',
  tradingExperience: 'advanced',
  onboardingCompleted: true,
  hasPersonalKey: false,
}

function isFileMode(): boolean {
  return (
    !import.meta.env.VITE_SUPABASE_URL ||
    import.meta.env.VITE_STORAGE_BACKEND === 'file'
  )
}

// ==================== Supabase client (lazy) ====================

let _supabase: SupabaseClient | null = null
function getSupabase(): SupabaseClient {
  if (!_supabase) {
    _supabase = createClient(
      import.meta.env.VITE_SUPABASE_URL!,
      import.meta.env.VITE_SUPABASE_ANON_KEY!,
    )
  }
  return _supabase
}

// ==================== Helper ====================

async function fetchProfile(accessToken: string): Promise<AuthUser> {
  const res = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) throw new Error('Failed to load user profile')
  return res.json() as Promise<AuthUser>
}

// ==================== Hook ====================

export function useAuth(): AuthState {
  const [user, setUser] = useState<AuthUser | null>(isFileMode() ? FILE_MODE_USER : null)
  const [loading, setLoading] = useState(!isFileMode())
  const [accessToken, setAccessTokenState] = useState<string | null>(isFileMode() ? 'file-mode' : null)

  // Keep the API client module in sync with the current token.
  const setAccessToken = useCallback((token: string | null) => {
    setAccessTokenState(token)
    setClientToken(token)
  }, [])

  // In file mode there's nothing to initialise.
  useEffect(() => {
    if (isFileMode()) {
      // Register a no-op refresh so fetchJson never redirects in file mode.
      setOnRefresh(async () => 'file-mode')
      return
    }

    const supabase = getSupabase()

    const loadSession = async (session: Session | null) => {
      if (!session) { setUser(null); setLoading(false); return }
      setAccessToken(session.access_token)
      try {
        const profile = await fetchProfile(session.access_token)
        setUser(profile)
      } catch {
        setUser(null)
      } finally {
        setLoading(false)
      }
    }

    // Register refresh callback for fetchJson 401 retry.
    setOnRefresh(async () => {
      const { data, error } = await supabase.auth.refreshSession()
      if (error || !data.session) return null
      setAccessToken(data.session.access_token)
      return data.session.access_token
    })

    // Load existing session on mount.
    supabase.auth.getSession().then(({ data }) => loadSession(data.session))

    // Listen for auth state changes (login, logout, token refresh).
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      loadSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    if (isFileMode()) return
    const { error } = await getSupabase().auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message)
  }, [])

  const signUp = useCallback(async (email: string, password: string, name?: string, referralCode?: string) => {
    if (isFileMode()) return
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name, referralCode }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Signup failed' }))
      throw new Error(err.error || 'Signup failed')
    }
  }, [])

  const sendMagicLink = useCallback(async (email: string) => {
    if (isFileMode()) return
    const { error } = await getSupabase().auth.signInWithOtp({ email })
    if (error) throw new Error(error.message)
  }, [])

  const signOut = useCallback(async () => {
    if (isFileMode()) return
    await getSupabase().auth.signOut()
    setUser(null)
    setAccessToken(null)  // syncs state + client module
  }, [setAccessToken])

  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (isFileMode()) return 'file-mode'
    const { data, error } = await getSupabase().auth.refreshSession()
    if (error || !data.session) return null
    setAccessToken(data.session.access_token)  // syncs state + client module
    return data.session.access_token
  }, [setAccessToken])

  const updateProfile = useCallback(async (fields: Partial<Omit<AuthUser, 'id' | 'email' | 'role'>>) => {
    if (isFileMode()) return
    if (!accessToken) throw new Error('Not authenticated')
    const res = await fetch('/api/auth/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(fields),
    })
    if (!res.ok) throw new Error('Failed to update profile')
    const profile = await fetchProfile(accessToken)
    setUser(profile)
  }, [accessToken])

  return { user, loading, accessToken, signIn, signUp, sendMagicLink, signOut, refreshSession, updateProfile }
}
