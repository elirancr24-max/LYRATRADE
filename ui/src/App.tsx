import { useState, useEffect, useCallback } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, AuthGuard } from './contexts/AuthContext'
import { LoginPage } from './pages/auth/LoginPage'
import { SignupPage } from './pages/auth/SignupPage'
import { EmailVerificationPage } from './pages/auth/EmailVerificationPage'
import { OnboardingPage } from './pages/auth/OnboardingPage'
import { DashboardPage } from './pages/DashboardPage'
import { CommandPalette } from './components/CommandPalette'
import { LiveTicker } from './components/LiveTicker'
import { Sidebar } from './components/Sidebar'
import { t } from './i18n/he'
import { ChatPage } from './pages/ChatPage'
import { DiaryPage } from './pages/DiaryPage'
import { PortfolioPage } from './pages/PortfolioPage'
import { AutomationPage } from './pages/AutomationPage'
import { LogsPage } from './pages/LogsPage'
import { SettingsPage } from './pages/SettingsPage'
import { AIProviderPage } from './pages/AIProviderPage'
import { MarketDataPage } from './pages/MarketDataPage'
import { MarketPage } from './pages/MarketPage'
import { MarketDetailPage } from './pages/MarketDetailPage'
import { NewsPage } from './pages/NewsPage'
import { NewsCollectorPage } from './pages/NewsCollectorPage'
import { TradingPage } from './pages/TradingPage'
import { ConnectorsPage } from './pages/ConnectorsPage'
import { DevPage } from './pages/DevPage'
import { AdminPage } from './pages/AdminPage'
import { BillingPage } from './pages/BillingPage'
import { QuotaBanner } from './components/QuotaBanner'
import { ReferralPage } from './pages/ReferralPage'

export type Theme = 'default' | 'midnight-teal' | 'carbon-gold'
export const THEMES: { id: Theme; label: string }[] = [
  { id: 'default', label: 'GitHub Dark' },
  { id: 'midnight-teal', label: 'Midnight Teal' },
  { id: 'carbon-gold', label: 'Carbon Gold' },
]

export function applyTheme(theme: Theme) {
  if (theme === 'default') {
    document.documentElement.removeAttribute('data-theme')
  } else {
    document.documentElement.setAttribute('data-theme', theme)
  }
  localStorage.setItem('lyra-theme', theme)
}

export type Page =
  | 'dashboard' | 'chat' | 'diary' | 'portfolio' | 'news' | 'automation' | 'logs' | 'market' | 'market-data' | 'news-collector' | 'connectors'
  | 'trading'
  | 'ai-provider' | 'settings' | 'dev' | 'admin' | 'billing'

/** Page type → URL path mapping. Chat is the root, everything else maps to /slug. */
export const ROUTES: Record<Page, string> = {
  'dashboard': '/dashboard',
  'chat': '/',
  'diary': '/diary',
  'portfolio': '/portfolio',
  'automation': '/automation',
  'logs': '/logs',
  'market': '/market',
  'market-data': '/market-data',
  'news-collector': '/news-collector',
  'news': '/news',
  'connectors': '/connectors',
  'trading': '/trading',
  'ai-provider': '/ai-provider',
  'settings': '/settings',
  'dev': '/dev',
  'admin': '/admin',
  'billing': '/billing',
}

/**
 * Root component — wraps the entire app in AuthProvider and splits
 * public auth routes from the guarded application shell.
 */
export function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public routes — no auth required */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/verify-email" element={<EmailVerificationPage />} />
        <Route path="/r/:code" element={<ReferralPage />} />
        {/* Everything else requires authentication */}
        <Route path="/*" element={<AuthGuard><AppShell /></AuthGuard>} />
      </Routes>
    </AuthProvider>
  )
}

/** Authenticated application shell — sidebar, header, and all protected routes. */
function AppShell() {
  const [sseConnected, setSseConnected] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const location = useLocation()

  // Apply saved theme on mount
  useEffect(() => {
    const saved = (localStorage.getItem('lyra-theme') ?? 'default') as Theme
    applyTheme(saved)
  }, [])

  // Ctrl+K / Cmd+K opens command palette
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault()
      setPaletteOpen((v) => !v)
    }
  }, [])
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // Backend connectivity heartbeat — works on every page, not just chat.
  useEffect(() => {
    let cancelled = false
    const ping = async () => {
      try {
        const r = await fetch('/api/heartbeat/status', { cache: 'no-store' })
        if (!cancelled) setSseConnected(r.ok)
      } catch {
        if (!cancelled) setSseConnected(false)
      }
    }
    ping()
    const id = setInterval(ping, 5000)
    return () => { cancelled = true; clearInterval(id) }
  }, [])

  return (
    <div className="flex h-full">
      <QuotaBanner />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <Sidebar
        sseConnected={sseConnected}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-bg">
        <LiveTicker />
        {/* Mobile header — visible only below md */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-bg-secondary shrink-0 md:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-text-muted hover:text-text p-1 -mr-1"
            aria-label={t.app.openMenu}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M3 5h14M3 10h14M3 15h14" />
            </svg>
          </button>
          <span className="text-sm font-semibold text-text">OpenLyra</span>
        </div>
        <div key={location.pathname} className="page-fade-in flex-1 flex flex-col min-h-0">
          <Routes>
            {/* Onboarding — inside AuthGuard (requires login) but accessible before onboarding completion */}
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/" element={<ChatPage onSSEStatus={setSseConnected} />} />
            <Route path="/diary" element={<DiaryPage />} />
            <Route path="/portfolio" element={<PortfolioPage />} />
            <Route path="/automation" element={<AutomationPage />} />
            <Route path="/logs" element={<LogsPage />} />
            <Route path="/market" element={<MarketPage />} />
            <Route path="/market/:assetClass/:symbol" element={<MarketDetailPage />} />
            <Route path="/market-data" element={<MarketDataPage />} />
            <Route path="/news-collector" element={<NewsCollectorPage />} />
            <Route path="/news" element={<NewsPage />} />
            {/* Redirects for old URLs */}
            <Route path="/events" element={<Navigate to="/logs" replace />} />
            <Route path="/heartbeat" element={<Navigate to="/automation" replace />} />
            <Route path="/scheduler" element={<Navigate to="/automation" replace />} />
            <Route path="/agent-status" element={<Navigate to="/logs" replace />} />
            <Route path="/data-sources" element={<Navigate to="/market-data" replace />} />
            <Route path="/connectors" element={<ConnectorsPage />} />
            <Route path="/tools" element={<Navigate to="/settings" replace />} />
            <Route path="/trading" element={<TradingPage />} />
            <Route path="/ai-provider" element={<AIProviderPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/dev" element={<DevPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}
