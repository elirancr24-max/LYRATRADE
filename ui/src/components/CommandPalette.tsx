import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES, applyTheme, THEMES, type Theme } from '../App'

// ==================== Command registry ====================

interface Command {
  id: string
  label: string
  group: string
  keywords: string
  action: () => void
}

function useCommands(): Command[] {
  const navigate = useNavigate()
  const theme = (localStorage.getItem('lyra-theme') ?? 'default') as Theme

  return [
    // Navigation
    { id: 'nav-dashboard', label: 'לוח בקרה', group: 'ניווט', keywords: 'dashboard home', action: () => navigate(ROUTES.dashboard) },
    { id: 'nav-chat', label: 'צ׳אט עם לירה', group: 'ניווט', keywords: 'chat lyra', action: () => navigate(ROUTES.chat) },
    { id: 'nav-portfolio', label: 'תיק השקעות', group: 'ניווט', keywords: 'portfolio positions', action: () => navigate(ROUTES.portfolio) },
    { id: 'nav-market', label: 'נתוני שוק', group: 'ניווט', keywords: 'market prices', action: () => navigate(ROUTES.market) },
    { id: 'nav-news', label: 'חדשות', group: 'ניווט', keywords: 'news articles', action: () => navigate(ROUTES.news) },
    { id: 'nav-trading', label: 'חשבונות מסחר', group: 'ניווט', keywords: 'trading accounts broker', action: () => navigate(ROUTES.trading) },
    { id: 'nav-automation', label: 'אוטומציה', group: 'ניווט', keywords: 'heartbeat cron automation', action: () => navigate(ROUTES.automation) },
    { id: 'nav-logs', label: 'יומן אירועים', group: 'ניווט', keywords: 'logs events', action: () => navigate(ROUTES.logs) },
    { id: 'nav-ai-provider', label: 'ספק AI', group: 'ניווט', keywords: 'ai provider model', action: () => navigate(ROUTES['ai-provider']) },
    { id: 'nav-settings', label: 'הגדרות', group: 'ניווט', keywords: 'settings config', action: () => navigate(ROUTES.settings) },
    { id: 'nav-news-collector', label: 'איסוף חדשות RSS', group: 'ניווט', keywords: 'rss feeds collector', action: () => navigate(ROUTES['news-collector']) },
    { id: 'nav-connectors', label: 'מחברים', group: 'ניווט', keywords: 'connectors telegram mcp', action: () => navigate(ROUTES.connectors) },
    // Themes
    ...THEMES.map((th) => ({
      id: `theme-${th.id}`,
      label: `ערכת צבעים: ${th.label}`,
      group: 'עיצוב',
      keywords: `theme ${th.id} color palette`,
      action: () => applyTheme(th.id as Theme),
    })),
  ]
}

// ==================== Component ====================

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const commands = useCommands()

  const filtered = query.trim()
    ? commands.filter((c) =>
        c.label.toLowerCase().includes(query.toLowerCase()) ||
        c.keywords.toLowerCase().includes(query.toLowerCase()) ||
        c.group.toLowerCase().includes(query.toLowerCase())
      )
    : commands

  // Group results
  const groups: Record<string, Command[]> = {}
  for (const cmd of filtered) {
    if (!groups[cmd.group]) groups[cmd.group] = []
    groups[cmd.group].push(cmd)
  }

  const [selectedIdx, setSelectedIdx] = useState(0)

  useEffect(() => {
    setSelectedIdx(0)
  }, [query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [open])

  const execute = useCallback((cmd: Command) => {
    cmd.action()
    onClose()
  }, [onClose])

  const handleKey = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { onClose(); return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIdx((i) => Math.min(i + 1, filtered.length - 1)); return }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIdx((i) => Math.max(i - 1, 0)); return }
    if (e.key === 'Enter') { const cmd = filtered[selectedIdx]; if (cmd) execute(cmd) }
  }, [filtered, selectedIdx, execute, onClose])

  if (!open) return null

  let globalIdx = 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

      {/* Panel */}
      <div className="relative w-full max-w-[520px] mx-4 modal-enter">
        <div className="bg-bg-secondary border border-border rounded-xl shadow-2xl overflow-hidden">
          {/* Search input */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border/50">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-text-muted shrink-0">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              ref={inputRef}
              dir="rtl"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKey}
              placeholder="חפש פקודה..."
              className="flex-1 bg-transparent text-[14px] text-text placeholder:text-text-muted/60 outline-none"
            />
            <kbd className="hidden sm:flex items-center text-[10px] text-text-muted/50 border border-border px-1.5 py-0.5 rounded">ESC</kbd>
          </div>

          {/* Results */}
          <div className="max-h-[340px] overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="text-center text-[13px] text-text-muted py-8">אין תוצאות עבור &ldquo;{query}&rdquo;</p>
            ) : (
              Object.entries(groups).map(([group, cmds]) => (
                <div key={group}>
                  <p className="text-[10px] text-text-muted/60 uppercase tracking-widest px-4 py-1.5">{group}</p>
                  {cmds.map((cmd) => {
                    const idx = globalIdx++
                    const isSelected = idx === selectedIdx
                    return (
                      <button
                        key={cmd.id}
                        onMouseEnter={() => setSelectedIdx(idx)}
                        onClick={() => execute(cmd)}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-[13px] text-start transition-colors ${
                          isSelected ? 'bg-accent/10 text-text' : 'text-text-muted hover:bg-bg-tertiary'
                        }`}
                      >
                        <span className="flex-1">{cmd.label}</span>
                        {isSelected && (
                          <kbd className="text-[10px] border border-border/60 px-1.5 py-0.5 rounded text-text-muted/60">↵</kbd>
                        )}
                      </button>
                    )
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
