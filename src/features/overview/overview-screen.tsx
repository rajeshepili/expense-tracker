import { lazy, Suspense, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi, useNavigate, useRouter } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ConfirmDeleteDialog } from '#/features/shared/confirm-delete-dialog'
import { MonthNav } from '#/components/layout/month-nav'
import { PageHeader } from '#/components/layout/page-header'
import { PageError } from '#/components/layout/page-query-state'
import { PageShell } from '#/components/layout/page-shell'
import { BackupReminder, LocalDataCallout } from '#/features/shared/local-data'
import { SavingsSummary } from '#/features/overview/savings-summary'
import {
  deleteTransaction,
  getOverview,
  listAccounts,
} from '#/data/repository'
import { useCreateHotkey } from '#/hooks/use-create-hotkey'
import { useRecordRecurring } from '#/hooks/use-record-recurring'
import { formatQueryError } from '#/lib/errors'
import { currentYearMonth, formatYearMonth } from '#/lib/finance'
import { readCategoryView } from '#/lib/overview-helpers'
import type { CategoryView } from '#/lib/overview-helpers'
import { invalidateAfter } from '#/lib/query/invalidation'
import { navigateAfterPrefetch } from '#/lib/navigate-after-prefetch'
import { queryKeys } from '#/lib/query/keys'
import { OverviewBodySkeleton } from '#/components/layout/page-skeletons'
import { OverviewMonthStats } from '#/features/overview/overview-month-stats'
import { OverviewMonthOutlook } from '#/features/overview/overview-month-outlook'
import { OverviewRecentTransactions } from '#/features/overview/overview-recent-transactions'
import { OverviewCategoryBudget } from '#/features/overview/overview-category-budget'
import { OverviewRecurringPanel } from '#/features/overview/overview-recurring-panel'
import { OverviewAccountsPanel } from '#/features/overview/overview-accounts-panel'
import { OverviewHeaderActions } from '#/features/overview/overview-header-actions'
import type { LedgerTransaction } from '#/lib/types'
import { motion, resolveMonthDirection } from '#/lib/motion'

const routeApi = getRouteApi('/')

const BackupModal = lazy(() =>
  import('#/features/settings/backup-modal').then((m) => ({
    default: m.BackupModal,
  })),
)
const BudgetModal = lazy(() =>
  import('#/features/settings/budget-modal').then((m) => ({
    default: m.BudgetModal,
  })),
)
const RecordRecurringControls = lazy(() =>
  import('#/features/recurring/record-recurring-controls').then((m) => ({
    default: m.RecordRecurringControls,
  })),
)

/** Mounted only when AppGate renders Outlet (status=ready) — not on first-run. */
export function OverviewScreen() {
  const queryClient = useQueryClient()
  const router = useRouter()
  const navigate = useNavigate()
  const { month: monthParam } = routeApi.useSearch()
  const yearMonth = monthParam ?? currentYearMonth()
  const recorder = useRecordRecurring()
  const [deleting, setDeleting] = useState<LedgerTransaction | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  // Keep modals mounted after first open so close animations still work.
  const [budgetMounted, setBudgetMounted] = useState(false)
  const [backupMounted, setBackupMounted] = useState(false)
  const openBudget = (open: boolean) => {
    if (open) setBudgetMounted(true)
    setSettingsOpen(open)
  }
  const openBackup = (open: boolean) => {
    if (open) setBackupMounted(true)
    setBackupOpen(open)
  }
  const [categoryView, setCategoryView] =
    useState<CategoryView>(readCategoryView)
  const fetchOverview = async (month: string) => {
    const overview = await getOverview(month)
    queryClient.setQueryData(queryKeys.settings, overview.settings)
    return overview
  }
  const overviewQuery = useQuery({
    queryKey: queryKeys.overviewMonth(yearMonth),
    staleTime: 30_000,
    queryFn: () => fetchOverview(yearMonth),
    placeholderData: (prev) => prev,
  })
  const accountsQuery = useQuery({
    queryKey: queryKeys.accounts,
    staleTime: 30_000,
    queryFn: listAccounts,
    placeholderData: (prev) => prev,
  })

  function goMonth(next: string) {
    if (!motion.can('navigate')) return
    const direction = resolveMonthDirection(yearMonth, next)
    const prefetch = queryClient.prefetchQuery({
      queryKey: queryKeys.overviewMonth(next),
      queryFn: () => fetchOverview(next),
    })
    void motion.coalesceNavigate(`month:${next}`, async () => {
      await prefetch.catch(() => {})
      motion.month(
        () =>
          void navigate({
            to: '/',
            search: next === currentYearMonth() ? {} : { month: next },
          }),
        direction,
      )
    })
  }

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!deleting) throw new Error('No transaction selected')
      await deleteTransaction(deleting.id)
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, ['transactions', 'accounts'])
      setDeleting(null)
    },
  })

  useCreateHotkey(
    () => {
      void navigateAfterPrefetch(router, queryClient, {
        to: '/ledger',
        search: { new: true, month: yearMonth },
        month: yearMonth,
      })
    },
    settingsOpen || backupOpen || Boolean(deleting) || !motion.can('hotkey'),
  )

  if (overviewQuery.isPending) {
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
            <nav aria-label="Month navigation">
              <MonthNav
                monthFilter={monthParam}
                viewingMonth={yearMonth}
                onGoMonth={goMonth}
              />
            </nav>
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

  if (overviewQuery.isError) {
    return (
      <PageError
        title="Could not load overview"
        message={formatQueryError(overviewQuery.error)}
        onRetry={() => void overviewQuery.refetch()}
      />
    )
  }

  const {
    summary,
    priorSummary,
    remaining,
    budgetUsed,
    categories,
    recentTransactions,
    recurringMonthly,
    recurringOfBudget,
    upcomingRecurring,
    settings,
    monthBudget,
    projectedRemaining,
    projection,
    accounts: overviewAccounts,
    netWorth,
  } = overviewQuery.data
  const monthLabel = formatYearMonth(monthBudget.yearMonth)
  const openAccounts = (accountsQuery.data ?? []).filter(
    (account) => !account.closed,
  )
  const monthFetching = overviewQuery.isFetching && !overviewQuery.isPending

  return (
    <PageShell scroll="page">
      <LocalDataCallout />
      <BackupReminder />
      <PageHeader
        title="Overview"
        description={
          <nav aria-label="Month navigation">
            <MonthNav
              monthFilter={monthParam}
              viewingMonth={yearMonth}
              onGoMonth={goMonth}
              fetching={monthFetching}
            />
          </nav>
        }
        actions={
          <OverviewHeaderActions
            yearMonth={yearMonth}
            onBackup={() => openBackup(true)}
            onBudget={() => openBudget(true)}
          />
        }
      />

      <div
        className="month-view flex min-h-0 flex-col gap-4 md:gap-5"
        aria-busy={monthFetching || undefined}
      >
        <OverviewMonthStats
          yearMonth={yearMonth}
          currency={settings.currency}
          summary={summary}
          priorSummary={priorSummary}
          remaining={remaining}
          budgetUsed={budgetUsed}
          monthBudget={monthBudget}
        />

        <OverviewMonthOutlook
          yearMonth={yearMonth}
          currency={settings.currency}
          budget={monthBudget.budget}
          spent={summary.expenses}
          projectedRemaining={projectedRemaining}
          projection={projection}
          upcomingRecurring={upcomingRecurring}
        />

        <section className="grid shrink-0 gap-3 md:gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(16rem,1fr)]">
          <div className="flex min-w-0 flex-col gap-3 md:gap-4">
            <OverviewRecentTransactions
              yearMonth={yearMonth}
              currency={settings.currency}
              transactions={recentTransactions}
              onDelete={(transaction) => {
                deleteMutation.reset()
                setDeleting(transaction)
              }}
            />
            <SavingsSummary />
            <OverviewAccountsPanel
              currency={settings.currency}
              accounts={overviewAccounts}
              netWorth={netWorth}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-3 md:gap-4">
            <OverviewCategoryBudget
              yearMonth={yearMonth}
              monthLabel={monthLabel}
              currency={settings.currency}
              budget={monthBudget.budget}
              categories={categories}
              categoryView={categoryView}
              onCategoryViewChange={setCategoryView}
            />
            <OverviewRecurringPanel
              currency={settings.currency}
              recurringMonthly={recurringMonthly}
              recurringOfBudget={recurringOfBudget}
              upcomingRecurring={upcomingRecurring}
              recorder={recorder}
            />
          </div>
        </section>

        {upcomingRecurring.length > 0 ? (
          <Suspense fallback={null}>
            <RecordRecurringControls
              recorder={recorder}
              accounts={openAccounts}
              currencyHint={settings.currency}
            />
          </Suspense>
        ) : null}
      </div>

      <Suspense fallback={null}>
        {backupMounted ? (
          <BackupModal open={backupOpen} onOpenChange={openBackup} />
        ) : null}
        {budgetMounted ? (
          <BudgetModal
            open={settingsOpen}
            onOpenChange={openBudget}
            yearMonth={yearMonth}
          />
        ) : null}
      </Suspense>

      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null)
            deleteMutation.reset()
          }
        }}
        title={
          deleting?.type === 'transfer'
            ? `Delete transfer “${deleting.description}”?`
            : `Delete “${deleting?.description ?? 'transaction'}”?`
        }
        description={
          deleting?.type === 'transfer'
            ? 'Both linked transfer legs will be removed. This cannot be undone.'
            : 'This transaction will be removed. This cannot be undone.'
        }
        pending={deleteMutation.isPending}
        error={deleteMutation.error?.message ?? null}
        onConfirm={() => deleteMutation.mutate()}
      />
    </PageShell>
  )
}
