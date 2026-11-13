import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '#/lib/query/keys'
import {
  listSavingsGoals,
  getSettings,
  listCategories,
} from '#/data/repository'
import { combineQueryStatus } from '#/lib/query/status'
import { partitionSavingsGoals, savingsProgressPercent } from '#/lib/savings'

export function useSavingsList() {
  const goalsQuery = useQuery({
    queryKey: queryKeys.savingsGoals,
    queryFn: listSavingsGoals,
  })

  const settingsQuery = useQuery({
    queryKey: queryKeys.settings,
    queryFn: getSettings,
  })

  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: listCategories,
  })

  const goals = goalsQuery.data ?? []
  const currency = settingsQuery.data?.currency ?? 'USD'
  const categories = categoriesQuery.data ?? []

  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === 'income'),
    [categories],
  )

  const { open: activeGoals, complete: completedGoals } = useMemo(
    () => partitionSavingsGoals(goals),
    [goals],
  )

  const { isLoading, isError, errorMessage, retry } = combineQueryStatus([
    goalsQuery,
    settingsQuery,
  ])

  return {
    goals,
    activeGoals,
    completedGoals,
    currency,
    categories,
    incomeCategories,
    isLoading,
    isError,
    errorMessage,
    retry,
    savingsProgressPercent,
  }
}
