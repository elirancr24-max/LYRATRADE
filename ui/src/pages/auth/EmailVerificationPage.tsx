import { useNavigate } from 'react-router-dom'
import { useAuthContext } from '../../contexts/AuthContext'

export function EmailVerificationPage() {
  const { sendMagicLink } = useAuthContext()
  const navigate = useNavigate()

  const handleResend = async () => {
    const email = prompt('הזן את כתובת האימייל שלך')
    if (!email) return
    try {
      await sendMagicLink(email)
      alert('קישור חדש נשלח!')
    } catch {
      alert('שגיאה בשליחה — נסה שוב')
    }
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-sm text-center space-y-5">
        <div className="text-5xl">📬</div>
        <div>
          <h2 className="text-lg font-semibold text-text mb-2">אמת את האימייל שלך</h2>
          <p className="text-sm text-text-muted leading-relaxed">
            שלחנו לך קישור אימות. בדוק את תיבת הדואר ולחץ על הקישור כדי להפעיל את החשבון.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <button
            className="w-full bg-accent text-bg font-medium text-sm py-2 rounded hover:opacity-90"
            onClick={() => navigate('/login')}
          >
            חזור לכניסה
          </button>
          <button
            className="text-xs text-text-muted hover:text-text"
            onClick={handleResend}
          >
            לא קיבלת? שלח שוב
          </button>
        </div>
      </div>
    </div>
  )
}
