import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { RecurringExpenseRow } from '#/lib/types'
import { queryKeys } from '#/lib/query/keys'
import {
  createRecurring,
  updateRecurring,
  deleteRecurring,
  setRecurringActive,
} from '#/data/repository'
import { useOptimisticMutation } from '#/hooks/use-optimistic-mutation'
import {
  afterRecurringWrite,
  invalidateAfter,
} from '#/lib/query/invalidation'
import { ValidationError, makeMutationErrorHandler } from '#/lib/errors'
import { parseNonNegativeAmount } from '#/lib/finance'
import { rememberTransactionDefaults } from '#/lib/transaction-defaults'
import { soleAccountId } from '#/lib/sole-account'

export type RecurringFormState = {
  name: string
  kind: 'expense' | 'income'
  amount: string
  cadence: 'weekly' | 'monthly' | 'yearly'
  nextDate: string
  categoryId: string
  paymentMethodId: string
  active: boolean
}

export type RecurringSaveVars = {
  editingId: string | null
  name: string
  kind: 'expense' | 'income'
  amount: number
  cadence: 'weekly' | 'monthly' | 'yearly'
  nextDate: string
  categoryId: string
  paymentMethodId: string | null
  active: boolean
}

export function emptyRecurringForm(
  accounts: ReadonlyArray<{ id: string }> = [],
): RecurringFormState {
  return {
    name: '',
    kind: 'expense',
    amount: '',
    cadence: 'monthly',
    nextDate: '',
    categoryId: '',
    paymentMethodId: soleAccountId(accounts) ?? '',
    active: true,
  }
}

export function formFromRecurringRow(
  row: RecurringExpenseRow,
): RecurringFormState {
  return {
    name: row.name,
    kind: row.kind,
    amount: String(row.amount),
    cadence: row.cadence,
    nextDate: row.nextDate,
    categoryId: row.categoryId,
    paymentMethodId: row.paymentMethodId ?? '',
    active: row.active,
  }
}

export function sortRecurring(
  items: RecurringExpenseRow[],
): RecurringExpenseRow[] {
  return [...items].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1
    return new Date(a.nextDate).getTime() - new Date(b.nextDate).getTime()
  })
}

/** Shared create/update validation — used by toRecurringVars and tests. */
export function validateRecurringForm(form: RecurringFormState): {
  name: string
  amount: number
  categoryId: string
} {
  const name = form.name.trim()
  if (!name) {
    throw new ValidationError('Enter a name and a valid amount')
  }
  let amount: number
  try {
    amount = parseNonNegativeAmount(form.amount)
  } catch {
    throw new ValidationError('Enter a name and a valid amount')
  }
  if (!form.categoryId) {
    throw new ValidationError('Choose a category')
  }
  return { name, amount, categoryId: form.categoryId }
}

export function toRecurringVars(
  form: RecurringFormState,
  editingId: string | null,
  editingActive?: boolean,
): RecurringSaveVars {
  const { name, amount, categoryId } = validateRecurringForm(form)
  return {
    editingId,
    name,
    kind: form.kind,
    amount,
    cadence: form.cadence,
    nextDate: form.nextDate,
    categoryId,
    paymentMethodId: form.paymentMethodId || null,
    active: editingId ? (editingActive ?? form.active) : true,
  }
}

interface UseRecurringMutationsArgs {
  setSaveError: (error: string | null) => void
  setComposerOpen: (open: boolean) => void
  setDeleting: (item: RecurringExpenseRow | null) => void
  deleting: RecurringExpenseRow | null
  onClose: () => void
}

export function useRecurringMutations({
  setSaveError,
  setComposerOpen,
  setDeleting,
  deleting,
  onClose,
}: UseRecurringMutationsArgs) {
  const queryClient = useQueryClient()

  const saveMutation = useMutation({
    mutationFn: async (vars: RecurringSaveVars) => {
      if (vars.editingId) {
        await updateRecurring(vars.editingId, {
          name: vars.name,
          kind: vars.kind,
          amount: vars.amount,
          cadence: vars.cadence,
          nextDate: vars.nextDate,
          categoryId: vars.categoryId,
          paymentMethodId: vars.paymentMethodId,
          active: vars.active,
        })
      } else {
        await createRecurring({
          name: vars.name,
          kind: vars.kind,
          amount: vars.amount,
          cadence: vars.cadence,
          nextDate: vars.nextDate,
          categoryId: vars.categoryId,
          paymentMethodId: vars.paymentMethodId,
          active: true,
        })
      }
      return vars
    },
    onSuccess: async (vars) => {
      rememberTransactionDefaults({
        type: 'expense',
        categoryId: vars.categoryId,
        paymentMethodId: vars.paymentMethodId ?? '',
      })
      await invalidateAfter(queryClient, afterRecurringWrite)
    },
    onError: makeMutationErrorHandler(setSaveError, 'Could not save', {
      reopenDialog: () => setComposerOpen(true),
    }),
  })

  const toggleMutation = useOptimisticMutation<
    RecurringExpenseRow[],
    { id: string; active: boolean }
  >({
    queryClient,
    queryKey: queryKeys.recurring,
    invalidateKeys: ['recurring'],
    mutationFn: ({ id, active }) => setRecurringActive(id, active),
    onMutate: ({ id, active }) => {
      queryClient.setQueryData<RecurringExpenseRow[]>(
        queryKeys.recurring,
        (current) =>
          current?.map((row) => (row.id === id ? { ...row, active } : row)),
      )
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!deleting) throw new Error('No recurring item selected')
      await deleteRecurring(deleting.id)
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterRecurringWrite)
      setDeleting(null)
      onClose()
    },
    onError: makeMutationErrorHandler(setSaveError, 'Could not delete'),
  })

  return {
    saveMutation,
    toggleMutation,
    deleteMutation,
  }
}
