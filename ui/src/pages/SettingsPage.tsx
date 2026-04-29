import { useState, useEffect, useCallback, useMemo } from 'react'
import { api, type AppConfig } from '../api'
import type { ToolInfo } from '../api/tools'
import { Toggle } from '../components/Toggle'
import { SaveIndicator } from '../components/SaveIndicator'
import { ConfigSection, Field, inputClass } from '../components/form'
import { useAutoSave } from '../hooks/useAutoSave'
import { PageHeader } from '../components/PageHeader'
import { PageLoading, EmptyState } from '../components/StateViews'
import type { ConnectorsConfig } from '../api/types'
import { THEMES, applyTheme, type Theme } from '../App'

// ==================== Theme Section ====================

function ThemeSection() {
  const [current, setCurrent] = useState<Theme>((localStorage.getItem('lyra-theme') ?? 'default') as Theme)

  const handleChange = (id: Theme) => {
    applyTheme(id)
    setCurrent(id)
  }

  return (
    <ConfigSection title="מראה" description="ערכת צבעים של הממשק. השינוי מיידי ונשמר בדפדפן.">
      <div className="flex flex-wrap gap-2">
        {THEMES.map((th) => (
          <button
            key={th.id}
            onClick={() => handleChange(th.id)}
            className={`px-4 py-2 rounded-lg text-[13px] border transition-all ${
              current === th.id
                ? 'border-accent bg-accent/10 text-text font-medium shadow-[0_0_0_2px_rgba(88,166,255,0.2)]'
                : 'border-border text-text-muted hover:border-accent/40 hover:text-text hover:bg-bg-tertiary'
            }`}
          >
            {th.label}
          </button>
        ))}
      </div>
    </ConfigSection>
  )
}

// ==================== Settings Section ====================

function SettingsSection() {
  const [config, setConfig] = useState<AppConfig | null>(null)

  useEffect(() => {
    api.config.load().then(setConfig).catch(() => {})
  }, [])

  if (!config) return <PageLoading />

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-[880px] mx-auto">
        {/* Appearance */}
        <ThemeSection />
        {/* Agent */}
        <ConfigSection title="סוכן" description="הרשאות מערכת הקבצים וכלים עבור ה-AI. שינויים יחולו מהבקשה הבאה.">
          <div className="flex items-center justify-between gap-4 py-1">
            <div className="flex-1">
              <span className="text-sm font-medium text-text">
                מצב אבולוציה
              </span>
              <p className="text-[12px] text-text-muted mt-0.5 leading-relaxed">
                {config.agent?.evolutionMode
                  ? 'גישה מלאה לפרויקט — ה-AI יכול לשנות קוד מקור'
                  : 'מצב Sandbox — ה-AI יכול לערוך רק data/brain/'}
              </p>
            </div>
            <Toggle
              checked={config.agent?.evolutionMode || false}
              onChange={async (v) => {
                try {
                  await api.config.updateSection('agent', { ...config.agent, evolutionMode: v })
                  setConfig((c) => c ? { ...c, agent: { ...c.agent, evolutionMode: v } } : c)
                } catch {
                  // Toggle doesn't flip on failure
                }
              }}
            />
          </div>
        </ConfigSection>

        {/* Persona */}
        <ConfigSection title="פרסונה" description="ה-System prompt שמגדיר את אישיות אליס והתנהגותה. השינויים יחולו לאחר הפעלה מחדש של השרת.">
          <PersonaEditor />
        </ConfigSection>

        {/* Compaction */}
        <ConfigSection title="דחיסת הקשר" description="ניהול חלון ההקשר. כשהשיחה מתקרבת למקסימום ה-Context פחות Output, הודעות ישנות מסוכמות אוטומטית.">
          <CompactionForm config={config} />
        </ConfigSection>

        {/* Telegram */}
        <ConfigSection
          title="Telegram"
          description="חיבור בוט טלגרם — אליס תשלח ותקבל הודעות דרך הבוט. לא פעיל כרגע."
        >
          <TelegramForm config={config.connectors} onSave={(next) => setConfig((c) => c ? { ...c, connectors: next } : c)} />
        </ConfigSection>
      </div>
    </div>
  )
}

// ==================== Telegram Form ====================

function TelegramForm({ config, onSave }: { config: ConnectorsConfig; onSave: (next: ConnectorsConfig) => void }) {
  const [token, setToken] = useState(config.telegram?.botToken ?? '')
  const [chatIds, setChatIds] = useState(
    (config.telegram?.chatIds ?? []).join(', '),
  )
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async () => {
    setSaving(true)
    setSaved(false)
    setError(null)
    try {
      const ids = chatIds.split(',').map((s) => s.trim()).filter(Boolean).map(Number).filter((n) => !isNaN(n))
      const next: ConnectorsConfig = {
        ...config,
        telegram: {
          ...config.telegram,
          botToken: token || undefined,
          chatIds: ids,
        },
      }
      await api.config.updateSection('connectors', next)
      onSave(next)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'שמירה נכשלה')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="text-[12px] text-text-muted mb-3 leading-relaxed bg-bg-tertiary/50 border border-border rounded-md px-3 py-2">
        <strong className="text-text">הפעלה:</strong> צור בוט ב־<span dir="ltr" className="font-mono">@BotFather</span> בטלגרם, קבל token, והוסף אותו כאן. לאחר מכן הפעל את הבוט ב־connectors.json.
      </div>
      <Field label="Bot Token">
        <input
          className={inputClass}
          type="password"
          dir="ltr"
          placeholder="123456:ABC-DEF..."
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />
      </Field>
      <Field label="Chat IDs (מופרדים בפסיק)">
        <input
          className={inputClass}
          dir="ltr"
          placeholder="123456789, 987654321"
          value={chatIds}
          onChange={(e) => setChatIds(e.target.value)}
        />
      </Field>
      <div className="flex items-center gap-2 mt-2">
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn-primary-sm"
        >
          {saving ? 'שומר...' : 'שמור'}
        </button>
        {saved && (
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-green" />
            <span className="text-text-muted">נשמר</span>
          </span>
        )}
        {error && (
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-red" />
            <span className="text-red">{error}</span>
          </span>
        )}
      </div>
      <p className="text-[11px] text-text-muted mt-2">
        כדי להפעיל את הבוט, ערוך <span dir="ltr" className="font-mono">data/config/connectors.json</span> והגדר <span dir="ltr" className="font-mono">telegram.enabled: true</span>, ואז הפעל מחדש את השרת.
      </p>
    </>
  )
}

// ==================== Compaction Form ====================

function CompactionForm({ config }: { config: AppConfig }) {
  const [ctx, setCtx] = useState(String(config.compaction?.maxContextTokens || ''))
  const [out, setOut] = useState(String(config.compaction?.maxOutputTokens || ''))

  const data = useMemo(
    () => ({ maxContextTokens: Number(ctx), maxOutputTokens: Number(out) }),
    [ctx, out],
  )

  const save = useCallback(async (d: { maxContextTokens: number; maxOutputTokens: number }) => {
    await api.config.updateSection('compaction', d)
  }, [])

  const { status, retry } = useAutoSave({ data, save })

  return (
    <>
      <Field label="Max Context Tokens">
        <input className={inputClass} type="number" step={1000} value={ctx} onChange={(e) => setCtx(e.target.value)} />
      </Field>
      <Field label="Max Output Tokens">
        <input className={inputClass} type="number" step={1000} value={out} onChange={(e) => setOut(e.target.value)} />
      </Field>
      <SaveIndicator status={status} onRetry={retry} />
    </>
  )
}

// ==================== Persona Editor ====================

function PersonaEditor() {
  const [content, setContent] = useState('')
  const [filePath, setFilePath] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    api.persona.get()
      .then(({ content, path }) => {
        setContent(content)
        setFilePath(path)
      })
      .catch(() => setError('Failed to load persona'))
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      await api.persona.update(content)
      setDirty(false)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      setError('Failed to save')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="text-sm text-text-muted">טוען...</div>

  return (
    <>
      <textarea
        className={`${inputClass} min-h-[200px] max-h-[400px] resize-y font-mono text-xs leading-relaxed`}
        value={content}
        onChange={(e) => { setContent(e.target.value); setDirty(true) }}
      />
      <div className="flex items-center gap-2 mt-2">
        <button
          onClick={handleSave}
          disabled={saving || !dirty}
          className="btn-primary-sm"
        >
          {saving ? 'שומר...' : 'שמור'}
        </button>
        {saved && (
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-green" />
            <span className="text-text-muted">נשמר</span>
          </span>
        )}
        {error && (
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-red" />
            <span className="text-red">{error}</span>
          </span>
        )}
        {dirty && !saved && !error && (
          <span className="text-[11px] text-text-muted">שינויים לא שמורים</span>
        )}
      </div>
      {filePath && <p className="text-[11px] text-text-muted mt-1">{filePath}</p>}
    </>
  )
}

// ==================== Tools Section ====================

const GROUP_LABELS: Record<string, string> = {
  thinking: 'Thinking Kit',
  brain: 'Brain',
  browser: 'Browser',
  cron: 'Cron Scheduler',
  equity: 'Equity Data',
  'crypto-data': 'Crypto Data',
  'currency-data': 'Currency Data',
  news: 'News',
  'news-archive': 'News Archive',
  analysis: 'Analysis Kit',
  'crypto-trading': 'Crypto Trading',
  'securities-trading': 'Securities Trading',
}

interface ToolGroup {
  key: string
  label: string
  tools: ToolInfo[]
}

function ToolsSection() {
  const [inventory, setInventory] = useState<ToolInfo[]>([])
  const [disabled, setDisabled] = useState<Set<string>>(new Set())
  const [loaded, setLoaded] = useState(false)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  useEffect(() => {
    api.tools.load().then((res) => {
      setInventory(res.inventory)
      setDisabled(new Set(res.disabled))
      setLoaded(true)
    }).catch(() => {})
  }, [])

  const groups = useMemo<ToolGroup[]>(() => {
    const map = new Map<string, ToolInfo[]>()
    for (const t of inventory) {
      if (!map.has(t.group)) map.set(t.group, [])
      map.get(t.group)!.push(t)
    }
    return Array.from(map.entries()).map(([key, tools]) => ({
      key,
      label: GROUP_LABELS[key] ?? key,
      tools: tools.sort((a, b) => a.name.localeCompare(b.name)),
    }))
  }, [inventory])

  const configData = useMemo(
    () => ({ disabled: [...disabled].sort() }),
    [disabled],
  )

  const save = useCallback(async (d: { disabled: string[] }) => {
    await api.tools.update(d.disabled)
  }, [])

  const { status, retry } = useAutoSave({ data: configData, save, enabled: loaded })

  const toggleTool = useCallback((name: string) => {
    setDisabled((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }, [])

  const toggleGroup = useCallback((tools: ToolInfo[], enable: boolean) => {
    setDisabled((prev) => {
      const next = new Set(prev)
      for (const t of tools) {
        if (enable) next.delete(t.name)
        else next.add(t.name)
      }
      return next
    })
  }, [])

  const toggleExpanded = useCallback((key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  return (
    <div className="flex-1 overflow-y-auto">
      {!loaded ? (
        <PageLoading />
      ) : groups.length === 0 ? (
        <EmptyState title="אין כלים רשומים." description="כלים יופיעו כאן כשהשרת יתחיל." />
      ) : (
        <div className="max-w-[880px] mx-auto">
          <div className="flex items-center justify-between mb-4">
            <p className="text-[13px] text-text-muted">
              {inventory.length} כלים ב-{groups.length} קבוצות — שינויים יחולו בבקשה הבאה ל-AI
            </p>
            <SaveIndicator status={status} onRetry={retry} />
          </div>
          <div className="space-y-2">
            {groups.map((g) => (
              <ToolGroupCard
                key={g.key}
                group={g}
                disabled={disabled}
                expanded={expanded.has(g.key)}
                onToggleExpanded={() => toggleExpanded(g.key)}
                onToggleTool={toggleTool}
                onToggleGroup={toggleGroup}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ==================== ToolGroupCard ====================

interface ToolGroupCardProps {
  group: ToolGroup
  disabled: Set<string>
  expanded: boolean
  onToggleExpanded: () => void
  onToggleTool: (name: string) => void
  onToggleGroup: (tools: ToolInfo[], enable: boolean) => void
}

function ToolGroupCard({
  group,
  disabled,
  expanded,
  onToggleExpanded,
  onToggleTool,
  onToggleGroup,
}: ToolGroupCardProps) {
  const enabledCount = group.tools.filter((t) => !disabled.has(t.name)).length
  const noneEnabled = enabledCount === 0

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      {/* Group header */}
      <div className="flex items-center gap-3 px-4 py-2.5 bg-bg-secondary">
        <button
          onClick={onToggleExpanded}
          className="flex items-center gap-2 flex-1 text-left min-w-0"
        >
          <svg
            width="14" height="14" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            className={`shrink-0 transition-transform duration-150 ${expanded ? 'rotate-90' : ''}`}
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
          <span className="text-sm font-medium text-text truncate">{group.label}</span>
          <span className="text-[11px] text-text-muted shrink-0">
            {enabledCount}/{group.tools.length}
          </span>
        </button>
        <Toggle
          size="sm"
          checked={!noneEnabled}
          onChange={(v) => onToggleGroup(group.tools, v)}
        />
      </div>

      {/* Tool list */}
      <div
        className={`transition-all duration-150 ${
          expanded ? 'max-h-[2000px] opacity-100' : 'max-h-0 opacity-0'
        } overflow-hidden`}
      >
        <div className="divide-y divide-border">
          {group.tools.map((t) => {
            const enabled = !disabled.has(t.name)
            return (
              <div
                key={t.name}
                className={`flex items-center gap-3 px-4 py-2 ${
                  enabled ? '' : 'opacity-50'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <span className="text-[13px] text-text font-mono">{t.name}</span>
                  {t.description && (
                    <p className="text-[11px] text-text-muted mt-0.5 line-clamp-1">
                      {t.description}
                    </p>
                  )}
                </div>
                <Toggle
                  size="sm"
                  checked={enabled}
                  onChange={() => onToggleTool(t.name)}
                />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ==================== Page ====================

type Tab = 'settings' | 'tools'

const TABS: { key: Tab; label: string }[] = [
  { key: 'settings', label: 'הגדרות' },
  { key: 'tools', label: 'כלים' },
]

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>('settings')

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader title="הגדרות" />

      <div className="px-4 md:px-6 border-b border-border/60">
        <div className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3 py-2 text-sm font-medium transition-colors relative ${
                tab === t.key ? 'text-accent' : 'text-text-muted hover:text-text'
              }`}
            >
              {t.label}
              {tab === t.key && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent rounded-t" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0 px-4 md:px-8 py-6">
        <div className="flex-1 min-h-0">
          {tab === 'settings' ? <SettingsSection /> : <ToolsSection />}
        </div>
      </div>
    </div>
  )
}
