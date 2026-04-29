import type { ReactNode } from 'react'

// ==================== Skeleton ====================

export function SkeletonLine({ width = 'w-full', height = 'h-3' }: { width?: string; height?: string }) {
  return <div className={`skeleton ${width} ${height}`} />
}

export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div className="border border-border rounded-lg bg-bg-secondary p-4 space-y-3">
      <SkeletonLine width="w-1/3" height="h-4" />
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonLine key={i} width={i % 2 === 0 ? 'w-full' : 'w-3/4'} />
      ))}
    </div>
  )
}

export function SkeletonArticleList({ count = 5 }: { count?: number }) {
  return (
    <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="px-4 py-3 space-y-2 bg-bg-secondary">
          <SkeletonLine width={i % 3 === 0 ? 'w-3/4' : 'w-full'} height="h-3.5" />
          <div className="flex gap-2">
            <SkeletonLine width="w-16" height="h-2.5" />
            <SkeletonLine width="w-10" height="h-2.5" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ==================== Spinner ====================

interface SpinnerProps {
  size?: 'sm' | 'md'
}

export function Spinner({ size = 'md' }: SpinnerProps) {
  const dim = size === 'sm' ? 'w-4 h-4' : 'w-6 h-6'
  return (
    <div
      className={`${dim} border-2 border-accent/20 border-t-accent rounded-full animate-spin`}
    />
  )
}

// ==================== PageLoading ====================

export function PageLoading() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Spinner />
    </div>
  )
}

// ==================== EmptyState ====================

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
}

export function EmptyState({ icon, title, description }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-12 h-12 rounded-xl bg-bg-secondary border border-border/60 flex items-center justify-center text-text-muted/30 mb-4">
        {icon ?? (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M9 9h.01M15 9h.01M9 15h6" />
          </svg>
        )}
      </div>
      <p className="text-sm font-medium text-text-muted">{title}</p>
      {description && (
        <p className="text-[12px] text-text-muted/60 mt-1.5 max-w-[280px]">{description}</p>
      )}
    </div>
  )
}
