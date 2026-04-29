/**
 * AuthContext — provides auth state to the entire app.
 *
 * Wraps the app in AuthProvider; any component can read auth state via
 * useAuthContext(). AuthGuard redirects unauthenticated users to /login.
 */

import { createContext, useContext, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth, type AuthState } from '../hooks/useAuth'

// ==================== Context ====================

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuth()
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}

export function useAuthContext(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuthContext must be used inside <AuthProvider>')
  return ctx
}

// ==================== Auth guard ====================

/** Wraps a route tree; redirects to /login if no authenticated user. */
export function AuthGuard({ children }: { children: ReactNode }) {
  const { user, loading } = useAuthContext()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-text-muted text-sm">
        <span>טוען...</span>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Redirect to onboarding if not yet completed.
  if (!user.onboardingCompleted && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />
  }

  return <>{children}</>
}
