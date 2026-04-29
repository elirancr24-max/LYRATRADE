import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthContext } from '../../contexts/AuthContext'

type Step = 'name' | 'timezone' | 'currency' | 'experience' | 'plan'

const TIMEZONES = [
  'UTC', 'Asia/Jerusalem', 'America/New_York', 'America/Chicago',
  'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Asia/Tokyo',
  'Asia/Singapore', 'Australia/Sydney',
]

const CURRENCIES = ['USD', 'EUR', 'GBP', 'ILS', 'JPY', 'BTC', 'ETH']

const EXPERIENCE_OPTIONS = [
  { value: 'beginner', label: 'מתחיל', desc: 'חדש בעולם המסחר' },
  { value: 'intermediate', label: 'בינוני', desc: 'מנוסה עם כלים בסיסיים' },
  { value: 'advanced', label: 'מנוסה', desc: 'מסחר פעיל, מכיר אסטרטגיות' },
]

const STEPS: Step[] = ['name', 'timezone', 'currency', 'experience', 'plan']

export function OnboardingPage() {
  const { updateProfile, user } = useAuthContext()
  const navigate = useNavigate()

  const [step, setStep] = useState<Step>('name')
  const [name, setName] = useState(user?.name ?? '')
  const [timezone, setTimezone] = useState(user?.timezone ?? 'UTC')
  const [currency, setCurrency] = useState(user?.preferredCurrency ?? 'USD')
  const [experience, setExperience] = useState<'beginner' | 'intermediate' | 'advanced'>(
    user?.tradingExperience ?? 'beginner',
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stepIndex = STEPS.indexOf(step)
  const progress = ((stepIndex + 1) / STEPS.length) * 100

  const next = () => {
    const nextStep = STEPS[stepIndex + 1]
    if (nextStep) setStep(nextStep)
  }

  const complete = async () => {
    setSaving(true)
    setError(null)
    try {
      await updateProfile({ name, timezone, preferredCurrency: currency, tradingExperience: experience, onboardingCompleted: true })
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה בשמירה')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-xl font-bold text-text mb-1">ברוך הבא ל-OpenLyra</h1>
          <p className="text-xs text-text-muted">הגדרה מהירה — {STEPS.length} שלבים</p>
        </div>

        {/* Progress bar */}
        <div className="h-1 bg-border rounded-full overflow-hidden">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="bg-bg-secondary border border-border rounded-lg p-6 min-h-[240px] flex flex-col justify-between">
          {error && (
            <div className="text-xs text-red bg-red/10 border border-red/20 rounded px-3 py-2 mb-4">
              {error}
            </div>
          )}

          {/* Step: name */}
          {step === 'name' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-text mb-1">איך לקרוא לך?</h3>
                <p className="text-xs text-text-muted">לירה תשתמש בשם הזה בשיחות</p>
              </div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="השם שלך"
                className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-text focus:outline-none focus:border-accent/60"
              />
            </div>
          )}

          {/* Step: timezone */}
          {step === 'timezone' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-text mb-1">אזור הזמן שלך</h3>
                <p className="text-xs text-text-muted">לתזמון נכון של התראות ומסחר</p>
              </div>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-bg border border-border rounded px-3 py-2 text-sm text-text focus:outline-none focus:border-accent/60"
                dir="ltr"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </div>
          )}

          {/* Step: currency */}
          {step === 'currency' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-text mb-1">מטבע מועדף</h3>
                <p className="text-xs text-text-muted">לתצוגת ערכי תיק ורווח/הפסד</p>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {CURRENCIES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCurrency(c)}
                    className={`py-2 text-sm rounded border transition-colors ${
                      currency === c
                        ? 'border-accent text-accent bg-accent/10'
                        : 'border-border text-text-muted hover:border-accent/40'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step: experience */}
          {step === 'experience' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-text mb-1">רמת הניסיון שלך</h3>
                <p className="text-xs text-text-muted">לירה תתאים את עצמה אליך</p>
              </div>
              <div className="space-y-2">
                {EXPERIENCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setExperience(opt.value as 'beginner' | 'intermediate' | 'advanced')}
                    className={`w-full text-right px-3 py-2.5 rounded border transition-colors ${
                      experience === opt.value
                        ? 'border-accent bg-accent/10'
                        : 'border-border hover:border-accent/40'
                    }`}
                  >
                    <div className="text-sm text-text">{opt.label}</div>
                    <div className="text-xs text-text-muted">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step: plan */}
          {step === 'plan' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-text mb-1">בחר תוכנית</h3>
                <p className="text-xs text-text-muted">תוכל לשדרג בכל עת</p>
              </div>
              <div className="space-y-2">
                {[
                  { name: 'Free', price: 'חינם', features: '50 הודעות/יום, לירה בלבד' },
                  { name: 'Pro', price: '$29/חודש', features: '1,000 הודעות, כל הסוכנים, ברוקר אחד', highlight: true },
                  { name: 'Enterprise', price: '$99/חודש', features: 'ללא הגבלה, מולטי-חשבון, API' },
                ].map((plan) => (
                  <div
                    key={plan.name}
                    className={`px-3 py-2.5 rounded border text-right ${
                      plan.highlight ? 'border-accent bg-accent/5' : 'border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-text-muted" dir="ltr">{plan.price}</span>
                      <span className="text-sm font-medium text-text">{plan.name}</span>
                    </div>
                    <div className="text-xs text-text-muted mt-0.5">{plan.features}</div>
                  </div>
                ))}
                <p className="text-xs text-text-muted text-center pt-1">
                  מתחיל עם Free — שדרג מתי שתרצה
                </p>
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-2 pt-4">
            {stepIndex > 0 && (
              <button
                className="flex-1 text-sm text-text-muted border border-border py-2 rounded hover:border-accent/40 transition-colors"
                onClick={() => setStep(STEPS[stepIndex - 1])}
              >
                חזור
              </button>
            )}
            {step !== 'plan' ? (
              <button
                className="flex-1 bg-accent text-bg font-medium text-sm py-2 rounded hover:opacity-90"
                onClick={next}
              >
                הבא
              </button>
            ) : (
              <button
                className="flex-1 bg-accent text-bg font-medium text-sm py-2 rounded hover:opacity-90 disabled:opacity-50"
                disabled={saving}
                onClick={complete}
              >
                {saving ? 'שומר...' : 'התחל להשתמש'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
