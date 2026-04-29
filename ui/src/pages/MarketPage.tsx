import { PageHeader } from '../components/PageHeader'
import { SearchBox } from '../components/market/SearchBox'

export function MarketPage() {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <PageHeader title="שוק" description="חיפוש נכסים וצפייה בהיסטוריית מחירים." />
      <div className="flex-1 flex flex-col gap-6 px-4 md:px-8 py-4 min-h-0">
        <SearchBox />
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
          <div className="text-[14px] text-text-muted">בחרו נכס כדי להתחיל.</div>
          <div className="text-[12px] text-text-muted/60 max-w-md">
            חיפוש לפי סימול או שם. עבור מניות מוצגים פרופיל, ציטוט, נרות, מדדים עיקריים ודוחות
            כספיים. לסוגי נכסים אחרים מוצגת בשלב זה היסטוריית מחירים בלבד.
          </div>
        </div>
      </div>
    </div>
  )
}
