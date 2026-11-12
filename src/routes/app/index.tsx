import { lazy, Suspense } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { OverviewBodySkeleton } from '#/components/layout/page-skeletons'
import { PageShell } from '#/components/layout/page-shell'
import { isYearMonth } from '#/lib/finance'

type OverviewSearch = {
  month?: string
}

/**
 * Thin match stub — router loads this for `/` even while AppGate hides Outlet
 * during onboarding. Keep imports minimal so Overview UI stays off first-run.
 */
const OverviewScreen = lazy(() =>
  import('#/features/overview/overview-screen').then((m) => ({
    default: m.OverviewScreen,
  })),
)

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): OverviewSearch => {
    const month = typeof search.month === 'string' ? search.month : undefined
    return {
      month: month && isYearMonth(month) ? month : undefined,
    }
  },
  component: Home,
})

function Home() {
  return (
    <Suspense
      fallback={
        <PageShell
          scroll="page"
          aria-busy="true"
          aria-live="polite"
          aria-label="Loading overview…"
        >
          <span className="sr-only">Loading overview…</span>
          <OverviewBodySkeleton />
        </PageShell>
      }
    >
      <OverviewScreen />
    </Suspense>
  )
}
