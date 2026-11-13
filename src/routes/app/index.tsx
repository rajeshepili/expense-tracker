import { lazy, Suspense } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { PageLoading } from '#/components/layout/page-query-state'
import { isYearMonth } from '#/lib/finance'

type OverviewSearch = {
  month?: string
}

/**
 * Thin match stub — router loads this for `/` even while AppGate hides Outlet
 * during onboarding. Keep imports minimal so Overview UI stays off first-run.
 * Suspense uses PageLoading `overview` (skeleton only); header chrome lives in
 * OverviewLoadingShell inside the lazy Overview chunk.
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
      fallback={<PageLoading label="Loading overview…" variant="overview" />}
    >
      <OverviewScreen />
    </Suspense>
  )
}
