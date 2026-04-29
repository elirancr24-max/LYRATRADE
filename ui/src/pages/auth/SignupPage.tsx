import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthContext } from '../../contexts/AuthContext'

export function SignupPage() {
  const { signUp } = useAuthContext()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('הסיסמה חייבת להכיל לפחות 8 תווים')
      return
    }
    setLoading(true)
    try {
      const referralCode = sessionStorage.getItem('ref') ?? undefined
      await signUp(email, password, name || undefined, referralCode)
      sessionStorage.removeItem('ref')
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה ברישום')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center p-4">
        <div className="w-full max-w-sm text-center space-y-4">
          <div className="text-4xl">📬</div>
          <h2 className="text-lg font-semibold text-text">בדוק את האימייל שלך</h2>
          <p className="text-sm text-text-muted">
            שלחנו קישור אימות ל-<span className="text-text">{email}</span>.
            לחץ על הקישור כדי להשלים את ההרשמה.
          </p>
          <button
            className="text-accent text-sm hover:underline"
            onClick={() => navigate('/login')}
          >
            חזור להתחברות
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-text mb-1">OpenLyra</h1>
          <p className="text-sm text-text-muted">צור חשבון חדש</p>
        </div>

        <div className="bg-bg-secondary border border-border rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold text-text">הרשמה</h2>

          {error && (
            <div className="text-xs text-red bg-red/10 border border-red/20 rounded px-3 py-2">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs text-text-muted mb-1">שם (אופציונלי)</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-text focus:outline-none focus:border-accent/60"
                placeholder="השם שלך"
              />
            </div>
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
            <div>
              <label className="block text-xs text-text-muted mb-1">סיסמה (לפחות 8 תווים)</label>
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
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent text-bg font-medium text-sm py-2 rounded hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {loading ? 'רגע...' : 'צור חשבון'}
            </button>
          </form>

          <div className="text-center text-xs text-text-muted">
            יש לך כבר חשבון?{' '}
            <button className="text-accent hover:underline" onClick={() => navigate('/login')}>
              התחבר
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
