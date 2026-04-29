import { type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { type Page, ROUTES } from '../App'
import { t } from '../i18n/he'
import { useAuthContext } from '../contexts/AuthContext'

interface SidebarProps {
  sseConnected: boolean
  open: boolean
  onClose: () => void
}

// ==================== Nav item definitions ====================

interface NavLeaf {
  page: Page
  label: string
  icon: (active: boolean) => ReactNode
}

interface NavSection {
  sectionLabel: string
  items: NavLeaf[]
}

const NAV_SECTIONS: NavSection[] = [
  {
    sectionLabel: '',
    items: [
      {
        page: 'dashboard',
        label: 'לוח בקרה',
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
          </svg>
        ),
      },
      {
        page: 'chat',
        label: t.nav.chat,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        ),
      },
      {
        page: 'portfolio',
        label: t.nav.portfolio,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
            <path d="M8 21h8" />
            <path d="M12 17v4" />
            <path d="M7 10l3-3 2 2 5-5" />
          </svg>
        ),
      },
      {
        page: 'market',
        label: t.nav.market,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 4v16" />
            <rect x="5" y="8" width="4" height="8" rx="1" />
            <path d="M17 4v16" />
            <rect x="15" y="6" width="4" height="10" rx="1" />
          </svg>
        ),
      },
      {
        page: 'news',
        label: t.nav.news,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9h4" />
            <path d="M10 7h8" />
            <path d="M10 11h8" />
            <path d="M10 15h4" />
          </svg>
        ),
      },
      {
        page: 'diary',
        label: t.nav.diary,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
        ),
      },
    ],
  },
  {
    sectionLabel: t.nav.sectionAgent,
    items: [
      {
        page: 'automation',
        label: t.nav.automation,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
          </svg>
        ),
      },
    ],
  },
  {
    sectionLabel: t.nav.sectionData,
    items: [
      {
        page: 'market-data',
        label: t.nav.marketData,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="12" cy="5" rx="9" ry="3" />
            <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
          </svg>
        ),
      },
      {
        page: 'news-collector',
        label: t.nav.newsCollector,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 11a9 9 0 0 1 9 9" />
            <path d="M4 4a16 16 0 0 1 16 16" />
            <circle cx="5" cy="19" r="1" />
          </svg>
        ),
      },
    ],
  },
  {
    sectionLabel: t.nav.sectionIntegration,
    items: [
      {
        page: 'connectors',
        label: t.nav.connectors,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
          </svg>
        ),
      },
      {
        page: 'trading' as const,
        label: t.nav.trading,
        icon: (active: boolean) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 20h20" />
            <path d="M5 17V10" /><path d="M5 7V4" /><path d="M3 10h4" /><path d="M3 7h4" />
            <path d="M10 17V13" /><path d="M10 10V6" /><path d="M8 13h4" /><path d="M8 10h4" />
            <path d="M15 17V11" /><path d="M15 8V4" /><path d="M13 11h4" /><path d="M13 8h4" />
            <path d="M20 17V14" /><path d="M20 11V8" /><path d="M18 14h4" /><path d="M18 11h4" />
          </svg>
        ),
      },
      {
        page: 'ai-provider',
        label: t.nav.aiProvider,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73v1.27h1a7 7 0 0 1 7 7h1.27c.34-.6.99-1 1.73-1a2 2 0 1 1 0 4c-.74 0-1.39-.4-1.73-1H21a7 7 0 0 1-7 7v1.27c.6.34 1 .99 1 1.73a2 2 0 1 1-4 0c0-.74.4-1.39 1-1.73V21a7 7 0 0 1-7-7H2.73c-.34.6-.99 1-1.73 1a2 2 0 1 1 0-4c.74 0 1.39.4 1.73 1H4a7 7 0 0 1 7-7V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
            <circle cx="12" cy="14" r="3" />
          </svg>
        ),
      },
    ],
  },
  {
    sectionLabel: t.nav.sectionSystem,
    items: [
      {
        page: 'logs',
        label: t.nav.logs,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
        ),
      },
      {
        page: 'settings',
        label: t.nav.settings,
        icon: (active) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        ),
      },
      {
        page: 'dev' as const,
        label: t.nav.dev,
        icon: (active: boolean) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="16 18 22 12 16 6" />
            <polyline points="8 6 2 12 8 18" />
          </svg>
        ),
      },
      {
        page: 'billing' as const,
        label: 'חיוב',
        icon: (active: boolean) => (
          <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
            <line x1="1" y1="10" x2="23" y2="10" />
          </svg>
        ),
      },
    ],
  },
]

// ==================== Helpers ====================

/** Derive active page from current URL path */
function pathToPage(pathname: string): Page | null {
  for (const [page, path] of Object.entries(ROUTES) as [Page, string][]) {
    if (path === pathname) return page
    // Match root path for chat
    if (page === 'chat' && pathname === '/') return 'chat'
  }
  return null
}

/** Style for active indicator */
const INDICATOR_STYLE = { background: '#58a6ff' }

// ==================== Sidebar ====================

const ROLE_LABELS: Record<string, string> = {
  free: 'חינמי',
  pro: 'Pro',
  enterprise: 'Enterprise',
  admin: 'Admin',
}

const ROLE_COLORS: Record<string, string> = {
  free: 'text-text-muted bg-bg-tertiary',
  pro: 'text-blue-400 bg-blue-400/10',
  enterprise: 'text-purple-400 bg-purple-400/10',
  admin: 'text-accent bg-accent/10',
}

export function Sidebar({ sseConnected, open, onClose }: SidebarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const currentPage = pathToPage(location.pathname)
  const { user, signOut } = useAuthContext()

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  return (
    <>
      {/* Backdrop — mobile only */}
      <div
        className={`fixed inset-0 bg-black/50 z-40 md:hidden transition-opacity duration-200 ${
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
      />

      {/* Sidebar — fixed to right side in RTL */}
      <aside
        className={`
          w-[220px] h-full flex flex-col border-l border-border shrink-0
          fixed z-50 top-0 right-0 transition-transform duration-200
          bg-gradient-to-b from-bg-secondary via-bg-secondary to-bg
          ${open ? 'translate-x-0' : 'translate-x-full'}
          md:static md:translate-x-0 md:z-auto md:transition-none
        `}
      >
        {/* Branding */}
        <div className="px-5 py-4 flex items-center gap-2.5">
          <img
            src="/alice.ico"
            alt="Alice"
            className="w-7 h-7 rounded-lg ring-1 ring-accent/25 shadow-[0_0_8px_rgba(88,166,255,0.15)]"
            draggable={false}
          />
          <h1 className="text-[15px] font-semibold text-text">
            OpenLyra <span className="text-text-muted/60 font-normal text-[12px]">— לירה</span>
          </h1>
        </div>

        {/* Navigation */}
        <nav className="flex-1 flex flex-col px-2 overflow-y-auto">
          {NAV_SECTIONS.map((section, si) => (
            <div key={si} className={si > 0 ? 'mt-4' : ''}>
              {section.sectionLabel && (
                <p className="px-3 mb-1 text-[11px] font-medium text-text-muted/50 uppercase tracking-wider">
                  {section.sectionLabel}
                </p>
              )}
              <div className="flex flex-col gap-0.5">
                {section.items.map((item) => {
                  const isActive = currentPage === item.page
                  return (
                    <Link
                      key={item.page}
                      to={ROUTES[item.page]}
                      onClick={onClose}
                      className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all text-left ${
                        isActive
                          ? 'bg-accent/8 text-text shadow-[inset_0_0_0_1px_rgba(88,166,255,0.12)]'
                          : 'text-text-muted hover:text-text hover:bg-bg-tertiary/50'
                      }`}
                    >
                      <span
                        className={`absolute right-0 top-1.5 bottom-1.5 w-[3px] rounded-l-full transition-all duration-200 ${
                          isActive ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-50'
                        }`}
                        style={INDICATOR_STYLE}
                      />
                      <span className="flex items-center justify-center w-5 h-5">{item.icon(isActive)}</span>
                      {item.label}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Admin link — only shown to admins */}
        {user?.role === 'admin' && (
          <div className="px-2 pb-1 border-t border-border pt-2">
            <Link
              to="/admin"
              onClick={onClose}
              className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all ${
                currentPage === 'admin'
                  ? 'bg-accent/8 text-text'
                  : 'text-text-muted hover:text-text hover:bg-bg-tertiary/60'
              }`}
            >
              <span className="flex items-center justify-center w-5 h-5">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </span>
              Admin
            </Link>
          </div>
        )}

        {/* User profile */}
        {user && (
          <div className="px-3 pb-2 border-t border-border pt-3">
            <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg bg-bg-tertiary/40">
              {/* Avatar */}
              <div className="w-7 h-7 rounded-full bg-accent/20 flex items-center justify-center text-[12px] font-semibold text-accent shrink-0">
                {(user.name ?? user.email).slice(0, 1).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-medium text-text truncate leading-tight">
                  {user.name ?? user.email}
                </p>
                <span className={`inline-block text-[10px] px-1.5 py-0.5 rounded font-medium mt-0.5 ${ROLE_COLORS[user.role] ?? ROLE_COLORS.free}`}>
                  {ROLE_LABELS[user.role] ?? user.role}
                </span>
              </div>
              {/* Logout button */}
              <button
                onClick={handleSignOut}
                title="התנתק"
                className="shrink-0 p-1 rounded text-text-muted hover:text-red hover:bg-red/10 transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* SSE Connection Status */}
        <div className="px-4 py-3 border-t border-border">
          <div className="flex items-center gap-2 text-[12px] text-text-muted">
            <span className="relative flex h-2 w-2">
              {sseConnected ? (
                <span className="w-2 h-2 rounded-full bg-green" />
              ) : (
                <>
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red/60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-red" />
                </>
              )}
            </span>
            <span>{sseConnected ? t.app.connected : t.app.reconnecting}</span>
          </div>
        </div>
      </aside>
    </>
  )
}
