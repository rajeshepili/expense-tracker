import { Plus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { MonthNav } from '#/components/layout/month-nav'
import { PageHeader } from '#/components/layout/page-header'
import { PageLoading } from '#/components/layout/page-query-state'
import { PageShell } from '#/components/layout/page-shell'
import { OverviewBodySkeleton } from '#/components/layout/page-skeletons'

type OverviewLoadingShellProps = {
  /** When true, paint header + MonthNav stub for CLS stability while data loads. */
  withHeader?: boolean
  monthFilter?: string
  viewingMonth?: string
  onGoMonth?: (month: string) => void
}

/**
 * Shared Overview loading chrome for route Suspense (chunk) and screen pending (data).
 */
export function OverviewLoadingShell({
  withHeader = false,
  monthFilter,
  viewingMonth,
  onGoMonth,
}: OverviewLoadingShellProps) {
  if (!withHeader) {
    return <PageLoading label="Loading overview…" variant="overview" />
  }

  return (
    <PageShell
      scroll="page"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading overview…"
    >
      <span className="sr-only">Loading overview…</span>
      <PageHeader
        title="Overview"
        description={
          viewingMonth && onGoMonth ? (
            <nav aria-label="Month navigation">
              <MonthNav
                monthFilter={monthFilter}
                viewingMonth={viewingMonth}
                onGoMonth={onGoMonth}
              />
            </nav>
          ) : undefined
        }
        actions={
          <div className="flex w-full gap-1.5 sm:w-auto sm:items-center">
            <Button size="sm" className="flex-1 sm:flex-none" disabled>
              <Plus data-icon="inline-start" />
              Add
            </Button>
          </div>
        }
      />
      <OverviewBodySkeleton />
    </PageShell>
  )
}
