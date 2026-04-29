export interface SDKOption {
  id: string
  name: string
  description: string
  badge: string          // Short text shown in the avatar circle (e.g. "CC", "AL")
  badgeColor: string     // Tailwind text color class for the badge
  comingSoon?: boolean
  locked?: boolean       // Cannot be deselected (always active, multi-select only)
}

// Single-select mode (default): selected is a string, onSelect fires with the chosen id
interface SDKSelectorSingleProps {
  options: SDKOption[]
  selected: string
  onSelect: (id: string) => void
}

// Multi-select mode: selected is a string[], onToggle fires when a toggleable card is clicked
interface SDKSelectorMultiProps {
  options: SDKOption[]
  selected: string[]
  onToggle: (id: string) => void
}

type SDKSelectorProps = SDKSelectorSingleProps | SDKSelectorMultiProps

function isMulti(props: SDKSelectorProps): props is SDKSelectorMultiProps {
  return Array.isArray(props.selected)
}

export function SDKSelector(props: SDKSelectorProps) {
  const { options } = props
  const multi = isMulti(props)

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {options.map((opt) => {
        const isSelected = multi
          ? props.selected.includes(opt.id)
          : opt.id === props.selected
        const isDisabled = opt.comingSoon
        const isLocked = multi && opt.locked

        const handleClick = () => {
          if (isDisabled) return
          if (isLocked) return
          if (multi) {
            props.onToggle(opt.id)
          } else {
            ;(props as SDKSelectorSingleProps).onSelect(opt.id)
          }
        }

        return (
          <button
            key={opt.id}
            type="button"
            disabled={isDisabled}
            onClick={handleClick}
            className={`
              relative text-left rounded-lg border px-4 py-3.5 transition-all
              ${isSelected
                ? 'border-accent bg-accent/5 ring-1 ring-accent/30'
                : isDisabled
                  ? 'border-border/50 opacity-50 cursor-not-allowed'
                  : 'border-border hover:border-text-muted/40 hover:bg-bg-tertiary/30 cursor-pointer'
              }
              ${isLocked ? 'cursor-default' : ''}
            `}
          >
            {/* Coming Soon badge */}
            {isDisabled && (
              <span className="absolute top-2.5 right-2.5 text-[10px] font-medium text-text-muted/60 bg-bg-tertiary px-1.5 py-0.5 rounded">
בקרוב
              </span>
            )}

            {/* Locked badge (always active) */}
            {isLocked && !isDisabled && (
              <span className="absolute top-2.5 right-2.5 text-[10px] font-medium text-accent/70 bg-accent/10 px-1.5 py-0.5 rounded">
תמיד פעיל
              </span>
            )}

            {/* Selected indicator (non-locked) */}
            {isSelected && !isLocked && !isDisabled && (
              <span className="absolute top-2.5 right-2.5">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="8" r="8" className="fill-accent" />
                  <path d="M5 8l2 2 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            )}

            <div className="flex items-start gap-3">
              {/* Badge avatar */}
              <div className={`
                w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5
                text-[11px] font-bold tracking-wide
                ${isSelected ? 'bg-accent/15' : 'bg-bg-tertiary'}
                ${isSelected ? 'text-accent' : opt.badgeColor}
              `}>
                {opt.badge}
              </div>

              <div className="min-w-0 pr-5">
                <p className={`text-[13px] font-medium ${isSelected ? 'text-text' : isDisabled ? 'text-text-muted' : 'text-text'}`}>
                  {opt.name}
                </p>
                <p className="text-[11px] text-text-muted/70 mt-0.5 leading-relaxed">
                  {opt.description}
                </p>
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}

// ==================== Presets ====================

export const CRYPTO_SDK_OPTIONS: SDKOption[] = [
  {
    id: 'ccxt',
    name: 'CCXT',
    description: 'API מאוחד ל-100+ בורסות קריפטו. תומך ב-Binance, Bybit, OKX, Coinbase ועוד.',
    badge: 'CC',
    badgeColor: 'text-accent',
  },
  {
    id: 'binance-native',
    name: 'Binance Native SDK',
    description: 'אינטגרציה ישירה ל-Binance עם WebSocket וסוגי הזמנות מתקדמים.',
    badge: 'BN',
    badgeColor: 'text-yellow',
    comingSoon: true,
  },
  {
    id: 'bybit-native',
    name: 'Bybit Native SDK',
    description: 'API נטיבי של Bybit V5 עם תמיכה ב-unified trading account.',
    badge: 'BY',
    badgeColor: 'text-text-muted',
    comingSoon: true,
  },
  {
    id: 'okx-native',
    name: 'OKX Native SDK',
    description: 'API ישיר של OKX עם portfolio margin ו-copy trading.',
    badge: 'OK',
    badgeColor: 'text-text-muted',
    comingSoon: true,
  },
]

export const SECURITIES_SDK_OPTIONS: SDKOption[] = [
  {
    id: 'alpaca',
    name: 'Alpaca',
    description: 'מסחר במניות ו-ETFs אמריקאיים ללא עמלות, עם תמיכה במניות שבריריות.',
    badge: 'AL',
    badgeColor: 'text-green',
  },
  {
    id: 'ibkr',
    name: 'Interactive Brokers',
    description: 'ברוקר מולטי-נכסים גלובלי עם גישה ל-150+ שווקים ב-33 מדינות.',
    badge: 'IB',
    badgeColor: 'text-text-muted',
    comingSoon: true,
  },
  {
    id: 'schwab',
    name: 'Charles Schwab',
    description: 'ברוקר אמריקאי מלא עם מחקר מקיף ומסחר ללא עמלות.',
    badge: 'CS',
    badgeColor: 'text-text-muted',
    comingSoon: true,
  },
  {
    id: 'tradier',
    name: 'Tradier',
    description: 'API ידידותי למפתחים למסחר במניות ובאופציות.',
    badge: 'TR',
    badgeColor: 'text-text-muted',
    comingSoon: true,
  },
]

export const PLATFORM_TYPE_OPTIONS: SDKOption[] = [
  {
    id: 'ccxt',
    name: 'CCXT (קריפטו)',
    description: 'API מאוחד ל-100+ בורסות קריפטו. תומך ב-Binance, Bybit, OKX, Coinbase ועוד.',
    badge: 'CC',
    badgeColor: 'text-accent',
  },
  {
    id: 'alpaca',
    name: 'Alpaca (מניות)',
    description: 'מסחר במניות ו-ETFs אמריקאיים ללא עמלות, עם תמיכה במניות שבריריות.',
    badge: 'AL',
    badgeColor: 'text-green',
  },
  {
    id: 'ibkr',
    name: 'IBKR (Interactive Brokers)',
    description: 'מסחר מקצועי דרך TWS או IB Gateway. מניות, אופציות, חוזים, אגרות חוב.',
    badge: 'IB',
    badgeColor: 'text-orange-400',
  },
]

export const DATASOURCE_OPTIONS: SDKOption[] = [
  {
    id: 'marketData',
    name: 'נתוני שוק',
    description: 'נתונים פיננסיים מובנים — מחירים, נתוני יסוד, אינדיקטורים מאקרו.',
    badge: 'MD',
    badgeColor: 'text-green',
  },
  {
    id: 'news',
    name: 'חדשות',
    description: 'איסוף הזנות RSS/Atom וחיפוש בארכיון חדשות.',
    badge: 'NW',
    badgeColor: 'text-purple',
  },
]

export const CONNECTOR_OPTIONS: SDKOption[] = [
  {
    id: 'web',
    name: 'ממשק אינטרנט',
    description: 'ממשק שיחה והגדרה מבוסס דפדפן.',
    badge: 'WB',
    badgeColor: 'text-accent',
    locked: true,
  },
  {
    id: 'mcp',
    name: 'שרת MCP',
    description: 'גשר כלים עבור ספק Claude Code וסוכני AI חיצוניים.',
    badge: 'MC',
    badgeColor: 'text-purple',
    locked: true,
  },
  {
    id: 'mcpAsk',
    name: 'MCP Ask',
    description: 'נקודת קצה לשיחות רב-תור עבור סוכנים חיצוניים.',
    badge: 'MA',
    badgeColor: 'text-blue',
  },
  {
    id: 'telegram',
    name: 'טלגרם',
    description: 'התראות מובייל וצ׳אט דו-כיווני דרך בוט טלגרם.',
    badge: 'TG',
    badgeColor: 'text-cyan',
  },
]
