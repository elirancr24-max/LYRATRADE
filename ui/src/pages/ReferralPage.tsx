import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'

export function ReferralPage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()

  useEffect(() => {
    if (code) sessionStorage.setItem('ref', code)
    navigate('/signup', { replace: true })
  }, [code, navigate])

  return null
}
