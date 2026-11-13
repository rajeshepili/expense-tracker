import { formatQueryError } from '#/lib/errors'

export type QueryStatusSlice = {
  isPending: boolean
  isError: boolean
  error: unknown
  refetch: () => unknown
}

/**
 * Aggregate loading / error / retry for screen list hooks.
 * Uses `isPending` (not `isFetching`) so cached placeholder data does not
 * flash a full-page loader.
 */
export function combineQueryStatus(
  queries: readonly QueryStatusSlice[],
  options?: { retryQueries?: readonly QueryStatusSlice[] },
) {
  const isLoading = queries.some((q) => q.isPending)
  const failing = queries.find((q) => q.isError)
  const isError = Boolean(failing)
  const errorMessage = isError ? formatQueryError(failing?.error) : null
  const retryTargets = options?.retryQueries ?? queries

  return {
    isLoading,
    isError,
    errorMessage,
    retry: () => {
      for (const q of retryTargets) {
        void q.refetch()
      }
    },
  }
}
