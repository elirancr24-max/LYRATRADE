import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthContext } from '../../contexts/AuthContext'

export function LoginPage() {
  const { signIn, sendMagicLink } = useAuthContext()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/'

  const [mode, setMode] = useState<'password' | 'magic'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [magicSent, setMagicSent] = useState(false)

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await signIn(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה בהתחברות')
    } finally {
      setLoading(false)
    }
  }

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await sendMagicLink(email)
      setMagicSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה בשליחת הקישור')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-text mb-1">OpenLyra</h1>
          <p className="text-sm text-text-muted">סוכן מסחר חכם</p>
        </div>

        <div className="bg-bg-secondary border border-border rounded-lg p-6 space-y-5">
          <h2 className="text-base font-semibold text-text">התחברות</h2>

          {error && (
            <div className="text-xs text-red bg-red/10 border border-red/20 rounded px-3 py-2">
              {error}
            </div>
          )}

          {magicSent ? (
            <div className="text-sm text-text-muted text-center space-y-2">
              <p className="text-green font-medium">קישור נשלח!</p>
              <p>בדוק את תיבת הדואר שלך ולחץ על הקישור כדי להתחבר.</p>
              <button
                className="text-accent text-xs hover:underline"
                onClick={() => { setMagicSent(false); setMode('password') }}
              >
                חזור להתחברות רגילה
              </button>
            </div>
          ) : (
            <>
              {/* Mode toggle */}
              <div className="flex gap-2 text-xs">
                <button
                  onClick={() => setMode('password')}
                  className={`flex-1 py-1.5 rounded border transition-colors ${
                    mode === 'password'
                      ? 'border-accent text-accent bg-accent/10'
                      : 'border-border text-text-muted hover:border-accent/50'
                  }`}
                >
                  סיסמה
                </button>
                <button
                  onClick={() => setMode('magic')}
                  className={`flex-1 py-1.5 rounded border transition-colors ${
                    mode === 'magic'
                      ? 'border-accent text-accent bg-accent/10'
                      : 'border-border text-text-muted hover:border-accent/50'
                  }`}
                >
                  קישור קסם
                </button>
              </div>

              <form onSubmit={mode === 'password' ? handlePasswordLogin : handleMagicLink} className="space-y-3">
                <div>
                  <label className="block text-xs text-text-muted mb-1">אימייל</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-text focus:outline-none focus:border-accent/60"
                    placeholder="you@example.com"
                    dir="ltr"
                  />
                </div>

                {mode === 'password' && (
                  <div>
                    <label className="block text-xs text-text-muted mb-1">סיסמה</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-text focus:outline-none focus:border-accent/60"
                      placeholder="••••••••"
                      dir="ltr"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-accent text-bg font-medium text-sm py-2 rounded hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  {loading ? 'רגע...' : mode === 'password' ? 'התחבר' : 'שלח קישור'}
                </button>
              </form>

              <div className="text-center text-xs text-text-muted">
                אין לך חשבון?{' '}
                <button
                  className="text-accent hover:underline"
                  onClick={() => navigate('/signup')}
                >
                  הירשם
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
