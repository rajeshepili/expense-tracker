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
import {
  ValidationError,
  getErrorMessage,
  makeMutationErrorHandler,
} from '#/lib/errors'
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
  name: string
  kind: 'expense' | 'income'
  amount: number
  cadence: 'weekly' | 'monthly' | 'yearly'
  nextDate: string
  categoryId: string
  paymentMethodId: string | null
  active: boolean
}

export function emptyRecurringForm(): RecurringFormState {
  return {
    name: '',
    kind: 'expense',
    amount: '',
    cadence: 'monthly',
    nextDate: '',
    categoryId: '',
    paymentMethodId: '',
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

/** Shared create/update validation — used by handleSubmit and mutationFn. */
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

interface UseRecurringFormArgs {
  onClose: () => void
  editing: RecurringExpenseRow | null
  form: RecurringFormState
  setForm: React.Dispatch<React.SetStateAction<RecurringFormState>>
  setComposerOpen: (open: boolean) => void
  reset: () => void
  setSaveError: (error: string | null) => void
  setDeleting: (item: RecurringExpenseRow | null) => void
  deleting: RecurringExpenseRow | null
  accounts: ReadonlyArray<{ id: string }>
}

export function useRecurringForm({
  onClose,
  editing,
  form,
  setForm,
  setComposerOpen,
  reset,
  setSaveError,
  setDeleting,
  deleting,
  accounts,
}: UseRecurringFormArgs) {
  const queryClient = useQueryClient()

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { name, amount, categoryId } = validateRecurringForm(form)
      if (editing) {
        await updateRecurring(editing.id, {
          name,
          kind: form.kind,
          amount,
          cadence: form.cadence,
          nextDate: form.nextDate,
          categoryId,
          paymentMethodId: form.paymentMethodId || null,
          active: editing.active,
        })
      } else {
        await createRecurring({
          name,
          kind: form.kind,
          amount,
          cadence: form.cadence,
          nextDate: form.nextDate,
          categoryId,
          paymentMethodId: form.paymentMethodId || null,
          active: true,
        })
      }
    },
    onSuccess: async () => {
      rememberTransactionDefaults({
        type: 'expense',
        categoryId: form.categoryId,
        paymentMethodId: form.paymentMethodId,
      })
      await invalidateAfter(queryClient, afterRecurringWrite)
      onClose()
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

  function openCreate() {
    reset()
    const sole = soleAccountId(accounts)
    setForm((current) => ({
      ...current,
      active: true,
      paymentMethodId: sole ?? current.paymentMethodId,
    }))
    setComposerOpen(true)
  }

  function openEdit(row: RecurringExpenseRow) {
    setForm(formFromRecurringRow(row))
    setComposerOpen(true)
  }

  function handleSubmit() {
    setSaveError(null)
    try {
      validateRecurringForm(form)
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Could not save'))
      return
    }
    saveMutation.mutate()
  }

  function askDelete(item: RecurringExpenseRow) {
    setDeleting(item)
  }

  const isSubmitting =
    saveMutation.isPending ||
    deleteMutation.isPending ||
    toggleMutation.isPending

  return {
    saveMutation,
    toggleMutation,
    deleteMutation,
    openCreate,
    openEdit,
    handleSubmit,
    askDelete,
    isSubmitting,
  }
}
