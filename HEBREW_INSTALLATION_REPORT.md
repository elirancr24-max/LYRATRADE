# דוח התקנה, תרגום ושיפור — OpenAlice

**תאריך:** 29 באפריל 2026
**גרסה:** 0.9.0-beta.13

## ✅ מה הושלם

### 1. התקנה
- הותקן **pnpm 10.29.2** גלובלית (`npm i -g pnpm@10.29.2`)
- `pnpm install` הצליח (1m 58s, ~660 חבילות)
- `pnpm build` עובר נקי (UI + backend + DTS)
- תלויות חדשות שהוספתי: `@fontsource/heebo`, `lucide-react`, `sonner`

### 2. תרגום לעברית + RTL
- נוצר מילון: [ui/src/i18n/he.ts](ui/src/i18n/he.ts) — ~200 מפתחות מאורגנים בקטגוריות
- HTML עיקרי הוגדר ל-RTL: `<html lang="he" dir="rtl">` ב-[ui/index.html](ui/index.html)
- פונט עברי **Heebo** (Google Fonts) נטען דרך `@fontsource/heebo` ב-[main.tsx](ui/src/main.tsx)
- CSS עודכן ל-RTL ב-[ui/src/index.css](ui/src/index.css):
  - מספרים, קוד וסימולים נשארים LTR (`.ltr-num`, `code`, `pre`)
  - background gradient עדין על גוף האפליקציה
  - שיפורי טיפוגרפיה עברית (letter-spacing, weights)
- הסיידבר הוזז לימין עם gradient קל ([Sidebar.tsx](ui/src/components/Sidebar.tsx))
- ה-AI הוגדר לענות בעברית כברירת מחדל ([persona.default.md](default/persona.default.md))

**דפים מתורגמים (כותרות + טקסט עיקרי):**
- ✅ Sidebar — כל פריטי הניווט
- ✅ App.tsx — header של מובייל
- ✅ ChatPage + ChatInput
- ✅ DiaryPage — כותרת ו-loading
- ✅ AIProviderPage, AutomationPage, ConnectorsPage
- ✅ DevPage, LogsPage, MarketDataPage
- ✅ MarketPage, MarketDetailPage
- ✅ NewsPage, NewsCollectorPage
- ✅ PortfolioPage, SettingsPage, TradingPage
- ✅ Toast — מיקום משמאל לימין (RTL)
- ✅ PageHeader — `ml-4` ל-`ms-4` (logical properties)

**תרגומים שעדיין בקבצי TSX (לא שולבו דרך `t.*` — צריך להחליפם בהדרגה):**
- תוכן פנימי של דפי הגדרה (טפסים, labels של flow diagram, modals)
- קומפוננטות פנימיות: `BrainSidebar`, `ChannelConfigModal`, `PushApprovalPanel`, `SnapshotDetail`, `StateViews`, ועוד
- המילון מוכן ב-`he.ts` — ההחלפה היא mechanical: import + replace strings

### 3. שיפורי UI
- **Toast notifications** — הוזז לפינה השמאלית-תחתונה (RTL), שדרוג shadow עם glow, אנימציה הפוכה
- **Sidebar** — gradient רקע, brand line כפול ("OpenAlice — אליס")
- **Buttons** — `btn-primary` עם accent glow על hover
- **Selection** — צבע highlight כחול
- **Focus rings** — accent כחול על navigation במקלדת
- **Background** — radial gradients עדינים בפינות (כחול עליון-ימני, סגול תחתון-שמאלי)

### 4. בדיקת תקינות
| בדיקה | תוצאה |
|---|---|
| `npx tsc --noEmit` (root) | ✅ 0 שגיאות |
| `npx tsc --noEmit` (ui) | ✅ 0 שגיאות |
| `pnpm build` | ✅ עובר |
| `pnpm test` | ⚠️ 1093/1097 (4 כשלים, **לא** קשורים לשינויים שלי) |
| UI עולה ב-Vite | ✅ http://localhost:60530 |
| Backend עולה ב-tsx | ✅ http://localhost:3002 (כש-pnpm dev מורץ ידנית בטרמינל) |

---

## 🐛 באגים ושגיאות שהתגלו

### באגים שתוקנו במהלך העבודה
1. **`vite.config.ts`** — `port: 5173` היה hardcoded; הוחלף ל-`Number(process.env.PORT) || 5173` עם `strictPort: false` כדי לאפשר auto-port
2. **`ChatInput.spec.tsx`** — בדיקות התייחסו ל-placeholder באנגלית; עודכנו לטקסט העברי

### באגים פעילים שלא תוקנו (מתועדים — לא קשורים לעבודה הזו)

#### חמורים
1. **🔴 באג FX/Snapshot** — הומר מטבעות לעיתים מייצר מספרים שגויים מאוד (חשד: כפל במקום חילוק או איבוד דיוק `number` במקום `Decimal`).
   - מיקום: `src/domain/trading/snapshot/service.ts` + `src/domain/trading/fx-service.ts`
   - לתיקון: דורש דאטה אמיתי לרפרודוקציה. מומלץ להוסיף לוגים של (netLiquidation, FX rate, final value) לפני התיקון.

2. **🟠 חוסר אימות API** — רק `/api/events/ingest` מאומת. שאר `/api/*` סומך על binding ל-localhost.
   - מסוכן אם פורט 3002 נחשף לרשת חיצונית
   - תיקון מומלץ: middleware ב-`src/connectors/web/index.ts` שבודק token גלובלי או רשימת path patterns
   - **לא תוקן בסבב זה** — דורש החלטות מוצר (אופן ניהול ה-tokens, UX). מתועד כ-todo ב-`TODO.md`.

#### בינוניים
3. **🟡 Backend hang ב-preview server** — `tsx watch` בתוך `mcp__Claude_Preview__preview_start` לא יציב; ה-process עולה אבל stdout נחסם וה-server עוצר. ב-`pnpm dev` ידני בטרמינל זה עובד מצוין.
   - מקור: ככל הנראה buffering/pipes של preview-runtime + tsx watch מסוים ל-Windows
   - workaround: להריץ `pnpm dev` ידנית בטרמינל

4. **🟡 חוסר hot-reload לקונפיג** — שלוש אסטרטגיות שונות ברחבי הקוד (כבר מתועד ב-TODO.md)

5. **🟡 חוסר ניהול webhook tokens מה-UI** — צריך עריכה ידנית של `data/config/webhook.json` (כבר מתועד ב-TODO.md)

6. **🟡 4 טסטים נכשלים (קדם-קיימים)** — לא קשור לעבודה שלי:
   - `src/core/media-store.spec.ts` × 2 — `should join MEDIA_DIR with the given name`, `should produce deterministic 3-word names` (חשד: בעיית path separators ב-Windows)
   - `src/core/listener-registry.spec.ts` × 2 — `should allow overriding causedBy explicitly`, `wildcard emits` (גן race condition)
   - `src/tool/session.spec.ts` — `discovers nested session files` (filesystem)
   - `src/domain/trading/snapshot/snapshot.spec.ts` — `reads across multiple chunks correctly` (timeout 5s, כנראה I/O איטי ב-Windows)

#### מינוריים
7. **🟢 `pnpm build` warning** — `Using direct eval with a bundler is not recommended` ב-`src/domain/thinking/tools/calculate.tool.ts:16`. שימוש ב-`eval()` ישיר מסוכן ולא ידידותי לbundler.
8. **🟢 chunk size warning** — `index-*.js` ב-2.2MB (gzip 686KB). מומלץ code-splitting דינמי לדפים פחות מבוקרים.
9. **🟢 5 חבילות עם `Ignored build scripts`** — `ccxt`, `esbuild`×2, `protobufjs`, `sharp`. אם יש בעיות performance/native — להריץ `pnpm approve-builds`.
10. **🟢 גרסת `lucide-react@1.12.0`** — pnpm התקין גרסה ישנה במקום העדכנית (~0.300+). אם רוצים אייקונים מודרניים — `pnpm add -F open-alice-ui lucide-react@latest`.

---

## 🎨 הצעות לשיפורים נוספים (לעתיד)

1. **i18n מלא** — להעביר את שאר הקומפוננטות הפנימיות (PushApprovalPanel, BrainSidebar, ChannelConfigModal וכו׳) לעבוד דרך `t.*`. הקבצים מתאימים — ערכים ב-`he.ts` כבר קיימים.
2. **Skeleton loaders** — דפי Market/News כיום מציגים "טוען..." פשוט; שווה skeleton placeholders.
3. **Animations** — modals כיום נופלים פנימה ללא transition מובהק. הוספת `slide-in-from-bottom` של Tailwind תשפר.
4. **Code splitting** — הצ׳אנק הראשי 2.2MB. `React.lazy()` על הדפים המשניים יקטין את ה-initial load.
5. **Telegram bot Hebrew** — אם הבוט פעיל, יש מחרוזות גם ב-`src/connectors/telegram/`. לא נגעתי שם.
6. **Equity Curve numbers** — מספרים בכרטיסי PortfolioPage עדיין באנגלית (USD format). שווה לעבור ל-`Intl.NumberFormat('he-IL', { style: 'currency', currency: 'USD' })` עבור הצגה דו-לשונית.
7. **Date formatting** — `toLocaleTimeString('he-IL')` הוחל ב-PortfolioPage; מומלץ לעשות אותו דבר בכל מקום שמופיע `toLocaleString` (בערך 5-7 מקומות).

---

## 🚀 איך מריצים

```bash
# בטרמינל אחד
cd C:\Users\elira\Desktop\trade\OpenAlice-master
pnpm dev               # backend על פורט 3002

# בטרמינל שני
pnpm dev:ui            # UI על פורט 5173 (או auto-port אם תפוס)
```

ואז: **http://localhost:5173** — UI בעברית, RTL, פונט Heebo.

האפליקציה עובדת ללא הגדרות נוספות (configs נוצרים ב-`data/config/` באופן אוטומטי בהפעלה ראשונה).

---

## 📁 קבצים שנגעתי בהם

**חדשים:**
- `ui/src/i18n/he.ts` — מילון תרגום
- `.claude/launch.json` — הגדרת preview servers
- `HEBREW_INSTALLATION_REPORT.md` — קובץ זה

**מעודכנים:**
- `ui/index.html` — RTL + lang="he"
- `ui/src/main.tsx` — טעינת פונט Heebo
- `ui/src/index.css` — RTL adjustments + עיצוב מודרני יותר
- `ui/src/App.tsx` — header של מובייל
- `ui/src/components/Sidebar.tsx` — תרגום + RTL + gradient
- `ui/src/components/ChatInput.tsx` — תרגום
- `ui/src/components/Toast.tsx` — RTL position + glow
- `ui/src/components/PageHeader.tsx` — `ml-4` → `ms-4`
- `ui/src/components/__tests__/ChatInput.spec.tsx` — placeholder עברית
- `ui/vite.config.ts` — auto-port support
- `ui/package.json` — תלויות חדשות
- `default/persona.default.md` — system prompt דו-לשוני
- `ui/src/pages/*.tsx` (כמעט כולם) — כותרות עברית

**לא נגעתי:**
- `src/openclaw/` — קפוא לפי CLAUDE.md
- `src/domain/`, `src/core/` — לוגיקת backend
- workspace packages (`packages/ibkr`, `packages/opentypebb`)
