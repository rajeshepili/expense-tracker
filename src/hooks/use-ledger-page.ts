import { useRef, useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { FundGoalOffer } from '#/features/savings/fund-goal-modal'
import type {
  CategoryType,
  LedgerSearch,
  LedgerTransaction,
  TransactionType,
} from '#/lib/types'
import { getErrorMessage } from '#/lib/errors'
import { currentYearMonth, todayIso } from '#/lib/finance'
import { useStore } from '@tanstack/react-form'
import { composerSubmitState, useAppForm } from '#/lib/form'
import { readTransactionDefaults } from '#/lib/transaction-defaults'
import { useLedgerList } from '#/lib/ledger-list'
import { useLedgerFilters } from '#/lib/ledger-filters'
import {
  useLedgerForm,
  createLedgerDefaults,
  emptyLedgerForm,
  formFromTransaction,
  formFromTransferLeg,
} from '#/lib/ledger-form'
import type { LedgerFormState } from '#/lib/ledger-form'
import { useComposer } from '#/hooks/use-composer'
import { useCreateHotkey } from './use-create-hotkey'
import { motion, resolveMonthDirection } from '#/lib/motion'

type LedgerNavigate = (opts: {
  search: LedgerSearch | ((prev: LedgerSearch) => LedgerSearch)
  replace?: boolean
}) => void

function useLedgerAppForm(
  onSubmit: (value: LedgerFormState) => Promise<void>,
) {
  return useAppForm({
    defaultValues: emptyLedgerForm(),
    onSubmit: async ({ value }) => {
      await onSubmit(value)
    },
  })
}

type LedgerAppForm = ReturnType<typeof useLedgerAppForm>

type UseLedgerPageArgs = {
  search: LedgerSearch
  navigate: LedgerNavigate
}

type LedgerPageLoading = { status: 'loading' }
type LedgerPageError = { status: 'error'; message: string; retry: () => void }
type LedgerPageReady = { status: 'ready' } & Omit<
  ReturnType<typeof useLedgerForm>,
  'submitForm'
> &
  ReturnType<typeof useLedgerFilters> & {
    descriptionRef: React.RefObject<HTMLInputElement | null>
    editing: LedgerTransaction | null
    form: LedgerFormState
    appForm: LedgerAppForm
    saveError: string | null
    composerOpen: boolean
    openEdit: (row: LedgerTransaction) => void
    openCreateInContext: () => void
    openDuplicate: (tx: LedgerTransaction) => void
    bindOpenChange: ReturnType<typeof useComposer>['bindOpenChange']
    monthFilter: string | undefined
    categoryFilter: string | undefined
    methodFilter: string | undefined
    viewingMonth: string | null
    categories: { id: string; name: string; type: CategoryType }[]
    methods: { id: string; name: string }[]
    rows: LedgerTransaction[]
    isCurrentMonth: boolean
    listMode: 'empty' | 'filtered' | 'rows'
    hasMore: boolean
    loadMore: () => void
    totalCount: number
    fundOffer: FundGoalOffer | null
    setFundOffer: (offer: FundGoalOffer | null) => void
    filteredCategories: { id: string; name: string }[]
    currency: string
    monthFetching: boolean
    goMonth: (month: string) => void
    setSearchFilter: (patch: {
      category?: string | null
      method?: string | null
      month?: string
    }) => void
    filterByMethod: (methodId: string) => void
    setType: (type: TransactionType) => void
    deleting: LedgerTransaction | null
    setDeleting: (tx: LedgerTransaction | null) => void
    askDelete: (transaction: LedgerTransaction) => void
    submitState: ReturnType<typeof composerSubmitState>
    handleSubmit: () => void
    commitQuery: () => void
  }

export function useLedgerPage({
  search,
  navigate,
}: UseLedgerPageArgs): LedgerPageLoading | LedgerPageError | LedgerPageReady {
  const descriptionRef = useRef<HTMLInputElement>(null)
  const lastSubmittedRef = useRef<LedgerFormState | null>(null)
  const openGenerationRef = useRef(0)

  const {
    new: openNew,
    edit: editId,
    month: monthFilter,
    category: categoryFilter,
    method: methodFilter,
    q: qParam,
  } = search

  const [fundOffer, setFundOffer] = useState<FundGoalOffer | null>(null)
  const [deleting, setDeleting] = useState<LedgerTransaction | null>(null)

  const {
    editing,
    saveError,
    composerOpen,
    setEditing,
    setSaveError,
    setComposerOpen,
    openEdit: openEditChrome,
    openCreate: openCreateChrome,
    reset,
    bindOpenChange,
  } = useComposer<LedgerTransaction>()

  const filterRef = useRef<'all' | TransactionType>('all')
  const queryRef = useRef('')
  const [debouncedQuery, setDebouncedQuery] = useState(search.q ?? '')
  const debouncedQueryRef = useRef(debouncedQuery)

  const {
    rows,
    categories,
    methods,
    viewingMonth,
    listQueryKey,
    totals: listTotals,
    hasMore,
    loadMore,
    isLoading,
    isFetching,
    isError,
    errorMessage,
    currency,
    retry,
  } = useLedgerList({
    search,
    filter: filterRef.current,
    query: debouncedQueryRef.current,
  })

  const {
    filter,
    setFilter: setFilterFromHook,
    query,
    setQuery: setQueryState,
    totals,
    narrowingFilters,
    filterChips,
    stripComposerSearch,
    clearFilters,
    clearChip,
    categoryFilterName,
    methodFilterName,
  } = useLedgerFilters({
    search,
    categories,
    methods,
    totals: listTotals,
    onNavigate: navigate,
  })

  filterRef.current = filter
  queryRef.current = query

  const setFilter: Dispatch<SetStateAction<'all' | TransactionType>> = (
    next,
  ) => {
    const value = typeof next === 'function' ? next(filter) : next
    filterRef.current = value
    setFilterFromHook(value)
  }
  const setQuery: Dispatch<SetStateAction<string>> = (next) => {
    setQueryState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next
      queryRef.current = value
      return value
    })
  }

  const submitFormRef = useRef<
    (value: LedgerFormState) => Promise<void>
  >(async () => {})

  const appForm = useLedgerAppForm(async (value) => {
    await submitFormRef.current(value)
  })

  const form = useStore(appForm.store, (state) => state.values)
  const formMeta = useStore(appForm.store, (state) => ({
    isDirty: state.isDirty,
    canSubmit: state.canSubmit,
    isSubmitting: state.isSubmitting,
  }))

  const filteredCategories = categories.filter((c) => {
    if (form.type === 'transfer') return false
    return form.type === 'income' ? c.type === 'income' : c.type === 'expense'
  })

  const {
    saveMutation,
    deleteMutation,
    transferMutation,
    submitForm,
    isSubmitting,
  } = useLedgerForm({
    listQueryKey,
    filteredCategories,
    methods,
    settingsCurrency: currency,
    onFundOffer: setFundOffer,
    editing,
    setSaveError,
    setComposerOpen,
    reset,
    lastSubmittedRef,
    onRestoreForm: (values) => appForm.reset(values),
  })
  submitFormRef.current = submitForm

  const submitState = composerSubmitState({
    ...formMeta,
    mutationPending: saveMutation.isPending || transferMutation.isPending,
  })

  function openCreateInContext() {
    openGenerationRef.current += 1
    saveMutation.reset()
    transferMutation.reset()
    appForm.reset(createLedgerDefaults(methods, viewingMonth))
    openCreateChrome()
  }

  function openEdit(row: LedgerTransaction) {
    const generation = ++openGenerationRef.current
    saveMutation.reset()
    transferMutation.reset()
    if (row.type === 'transfer') {
      void (async () => {
        setSaveError(null)
        try {
          const next = await formFromTransferLeg(row)
          if (generation !== openGenerationRef.current) return
          appForm.reset(next)
          setEditing(row)
          setComposerOpen(true)
        } catch (error) {
          if (generation !== openGenerationRef.current) return
          setSaveError(getErrorMessage(error, 'Could not open transfer'))
          setComposerOpen(true)
        }
      })()
      return
    }
    appForm.reset(formFromTransaction(row))
    openEditChrome(row)
  }

  function openDuplicate(tx: LedgerTransaction) {
    const generation = ++openGenerationRef.current
    saveMutation.reset()
    transferMutation.reset()
    if (tx.type === 'transfer') {
      void (async () => {
        const base = await formFromTransferLeg(tx)
        if (generation !== openGenerationRef.current) return
        appForm.reset({ ...base, date: todayIso() })
        openCreateChrome()
      })()
      return
    }
    appForm.reset({
      description: tx.description,
      amount: String(tx.amount),
      type: tx.type,
      categoryId: tx.categoryId ?? '',
      paymentMethodId: tx.paymentMethodId ?? '',
      fromAccountId: '',
      toAccountId: '',
      date: todayIso(),
    })
    openCreateChrome()
  }

  function askDelete(transaction: LedgerTransaction) {
    setDeleting(transaction)
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query)
      debouncedQueryRef.current = query
    }, 300)
    return () => window.clearTimeout(timer)
  }, [query])

  const commitQueryToUrl = () => {
    const trimmed = query.trim()
    if ((qParam ?? '') === trimmed) return
    navigate({
      search: (prev: LedgerSearch) => {
        const { q: _q, ...rest } = prev
        return trimmed ? { ...rest, q: trimmed } : rest
      },
      replace: true,
    })
  }
  const commitQueryToUrlRef = useRef(commitQueryToUrl)
  commitQueryToUrlRef.current = commitQueryToUrl
  const commitQuery = () => commitQueryToUrlRef.current()

  useEffect(() => {
    const row = editId
      ? rows.find((transaction) => transaction.id === editId)
      : null
    if (!openNew && !row) return
    let cancelled = false
    void (async () => {
      void motion.openOverlay('modal')
      if (cancelled) {
        motion.closeOverlay('modal')
        return
      }
      if (row) openEdit(row)
      else openCreateInContext()
      stripComposerSearch()
    })()
    return () => {
      cancelled = true
    }
  }, [openNew, editId, rows])

  // Prefills after open — reset so they stay the dirty baseline.
  useEffect(() => {
    if (!composerOpen || editing || form.type === 'transfer') return
    if (
      form.categoryId &&
      filteredCategories.some((c) => c.id === form.categoryId)
    )
      return
    const preferred =
      form.type === 'expense' || form.type === 'income'
        ? readTransactionDefaults().categoryIdByType[form.type]
        : undefined
    const next =
      filteredCategories.find((c) => c.id === preferred) ??
      filteredCategories[0]
    if (next) {
      appForm.reset({ ...appForm.state.values, categoryId: next.id })
    }
  }, [
    composerOpen,
    editing,
    form.categoryId,
    form.type,
    filteredCategories,
  ])

  useEffect(() => {
    if (!composerOpen || editing || form.type === 'transfer') return
    if (methods.length !== 1) return
    const sole = methods[0]?.id
    if (!sole || form.paymentMethodId === sole) return
    appForm.reset({ ...appForm.state.values, paymentMethodId: sole })
  }, [composerOpen, editing, form.type, form.paymentMethodId, methods])

  useEffect(() => {
    if (!composerOpen) return
    const frame = window.requestAnimationFrame(() => {
      descriptionRef.current?.focus()
      descriptionRef.current?.select()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [composerOpen, editing])

  useCreateHotkey(openCreateInContext, composerOpen || !motion.can('hotkey'))

  if (isLoading) {
    return { status: 'loading' as const }
  }

  if (isError) {
    return {
      status: 'error' as const,
      message: errorMessage ?? 'Unknown error',
      retry,
    }
  }

  const isCurrentMonth =
    viewingMonth !== null && viewingMonth === currentYearMonth()
  const listMode =
    rows.length === 0
      ? narrowingFilters
        ? ('filtered' as const)
        : ('empty' as const)
      : ('rows' as const)

  return {
    status: 'ready' as const,
    descriptionRef,
    filter,
    setFilter,
    query,
    setQuery,
    fundOffer,
    setFundOffer,
    editing,
    form,
    appForm,
    saveError,
    composerOpen,
    openEdit,
    bindOpenChange,
    monthFilter,
    categoryFilter,
    methodFilter,
    viewingMonth,
    categories,
    methods,
    filteredCategories,
    rows,
    totals,
    currency,
    monthFetching: isFetching,
    isCurrentMonth,
    listMode,
    hasMore,
    loadMore,
    totalCount: listTotals.count,
    filterChips,
    saveMutation,
    deleteMutation,
    transferMutation,
    openCreateInContext,
    openDuplicate,
    goMonth: (month: string) => {
      if (!motion.can('navigate')) return
      const next = month === 'all' ? currentYearMonth() : month
      const current = monthFilter ?? currentYearMonth()
      const direction = resolveMonthDirection(current, next)
      void motion.coalesceNavigate(`ledger-month:${next}`, async () => {
        motion.month(
          () =>
            void navigate({
              search: (prev) => ({ ...prev, month: next }),
              replace: true,
            }),
          direction,
        )
      })
    },
    clearFilters,
    clearChip,
    setSearchFilter: (patch: {
      category?: string | null
      method?: string | null
      month?: string
    }) => {
      navigate({
        search: (prev: LedgerSearch) => {
          const next = { ...prev }
          if ('category' in patch) {
            if (patch.category) next.category = patch.category
            else delete next.category
          }
          if ('method' in patch) {
            if (patch.method) next.method = patch.method
            else delete next.method
          }
          if (patch.month) next.month = patch.month
          return next
        },
        replace: true,
      })
    },
    filterByMethod: (methodId: string) =>
      navigate({
        search: (prev: LedgerSearch) => ({ ...prev, method: methodId }),
        replace: true,
      }),
    setType: (type: TransactionType) => {
      const defaults = readTransactionDefaults()
      const sole = methods.length === 1 ? (methods[0]?.id ?? null) : null
      const current = appForm.state.values
      appForm.setFieldValue('type', type)
      appForm.setFieldValue(
        'categoryId',
        type === 'transfer' ? '' : (defaults.categoryIdByType[type] ?? ''),
      )
      if (type !== 'transfer') {
        appForm.setFieldValue('fromAccountId', '')
        appForm.setFieldValue('toAccountId', '')
        appForm.setFieldValue(
          'paymentMethodId',
          current.paymentMethodId || sole || '',
        )
      } else {
        appForm.setFieldValue('paymentMethodId', '')
      }
    },
    submitState,
    handleSubmit: () => void appForm.handleSubmit(),
    commitQuery,
    askDelete,
    deleting,
    setDeleting,
    isSubmitting,
    categoryFilterName,
    methodFilterName,
    narrowingFilters,
    stripComposerSearch,
  }
}
