/**
 * QuotaBanner — sticky top banner shown when the user reaches 80 % of their
 * daily message quota. Disappears after the user dismisses it or a new day
 * resets the counter.
 *
 * Usage: mount once near the root of the app (inside the authenticated layout).
 * Listens for the `X-Quota-Warning` header via `setOnQuotaWarning()`.
 */

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { setOnQuotaWarning } from '../api/client.js'

export function QuotaBanner() {
  const [visible, setVisible] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    setOnQuotaWarning((warning) => {
      if (warning) setVisible(true)
    })
  }, [])

  if (!visible) return null

  return (
    <div className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between gap-4 bg-amber-500/90 px-4 py-2 text-sm text-black backdrop-blur">
      <span className="font-medium">
        ⚠️ הגעת ל-80% ממכסת ההודעות היומית שלך.
      </span>
      <div className="flex items-center gap-2">
        <button
          onClick={() => navigate('/billing')}
          className="rounded bg-black/20 px-3 py-1 font-semibold hover:bg-black/30 transition-colors"
        >
          שדרג לפרו
        </button>
        <button
          onClick={() => setVisible(false)}
          className="rounded px-2 py-1 hover:bg-black/20 transition-colors"
          aria-label="סגור"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
