import { useEffect, useMemo, useState } from 'react'
import type { LedgerFilterChip } from '#/features/ledger/ledger-filters'
import type { LedgerSearch, TransactionType } from '#/lib/types'
import { currentYearMonth } from '#/lib/finance'

function typeFromSearch(type: string | undefined): 'all' | TransactionType {
  if (type === 'expense' || type === 'income' || type === 'transfer')
    return type
  return 'all'
}

interface UseLedgerFiltersArgs {
  search: LedgerSearch
  categories: { id: string; name: string }[]
  methods: { id: string; name: string }[]
  /** Authoritative totals from SQL summary (not the paginated rows). */
  totals: { income: number; expenses: number }
  onNavigate: (opts: {
    search: LedgerSearch | ((prev: LedgerSearch) => LedgerSearch)
    replace?: boolean
  }) => void
}

export function useLedgerFilters({
  search,
  categories,
  methods,
  totals,
  onNavigate,
}: UseLedgerFiltersArgs) {
  const { category: categoryFilter, method: methodFilter, q: qParam } = search
  const [filter, setFilterState] = useState<'all' | TransactionType>(() =>
    typeFromSearch(search.type),
  )
  const [query, setQuery] = useState(qParam ?? '')

  useEffect(() => {
    setFilterState(typeFromSearch(search.type))
  }, [search.type])

  function setFilter(next: 'all' | TransactionType) {
    setFilterState(next)
    onNavigate({
      search: (prev: LedgerSearch) => {
        const nextSearch = { ...prev }
        if (next === 'all') delete nextSearch.type
        else nextSearch.type = next
        return nextSearch
      },
      replace: true,
    })
  }

  const categoryFilterName = useMemo(() => {
    if (!categoryFilter) return null
    return categories.find((c) => c.id === categoryFilter)?.name ?? null
  }, [categories, categoryFilter])

  const methodFilterName = useMemo(() => {
    if (!methodFilter) return null
    return methods.find((m) => m.id === methodFilter)?.name ?? null
  }, [methodFilter, methods])

  const narrowingFilters = Boolean(
    categoryFilter || methodFilter || filter !== 'all' || query.trim(),
  )

  function stripComposerSearch() {
    onNavigate({
      search: (prev: LedgerSearch) => {
        const { new: _new, edit: _edit, ...rest } = prev
        return rest
      },
      replace: true,
    })
  }

  function clearFilters() {
    setFilterState('all')
    setQuery('')
    onNavigate({
      search: { month: currentYearMonth() },
      replace: true,
    })
  }

  function clearChip(key: string) {
    if (key === 'type') {
      setFilter('all')
      return
    }
    if (key === 'q') {
      setQuery('')
      return
    }
    if (key === 'all-months') {
      onNavigate({
        search: (prev: LedgerSearch) => {
          const next = { ...prev }
          delete next.month
          return next
        },
        replace: true,
      })
      return
    }
    if (key === 'category') {
      onNavigate({
        search: (prev: LedgerSearch) => {
          const next = { ...prev }
          delete next.category
          return next
        },
        replace: true,
      })
      return
    }
    if (key === 'method') {
      onNavigate({
        search: (prev: LedgerSearch) => {
          const next = { ...prev }
          delete next.method
          return next
        },
        replace: true,
      })
    }
  }

  const filterChips = useMemo(() => {
    const chips: LedgerFilterChip[] = []
    if (search.month === 'all') {
      chips.push({ key: 'all-months', label: 'All months' })
    }
    if (categoryFilterName) {
      chips.push({ key: 'category', label: categoryFilterName })
    }
    if (methodFilterName) {
      chips.push({ key: 'method', label: methodFilterName })
    }
    if (filter !== 'all') {
      chips.push({ key: 'type', label: filter, outline: true })
    }
    if (query.trim()) {
      chips.push({ key: 'q', label: `“${query.trim()}”`, outline: true })
    }
    return chips
  }, [search.month, categoryFilterName, methodFilterName, filter, query])

  return {
    filter,
    setFilter,
    query,
    setQuery,
    categoryFilterName,
    methodFilterName,
    totals,
    narrowingFilters,
    filterChips,
    stripComposerSearch,
    clearFilters,
    clearChip,
  }
}
