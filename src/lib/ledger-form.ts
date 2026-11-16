import { useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { FundGoalOffer } from '#/features/savings/fund-goal-modal'
import type { LedgerTransaction, SavingsGoalRow } from '#/lib/types'
import { afterTransactionWrite } from '#/lib/query/invalidation'
import { queryKeys } from '#/lib/query/keys'
import {
  createTransaction,
  createTransfer,
  updateTransaction,
  updateTransfer,
  deleteTransaction,
} from '#/data/repository'
import { useOptimisticMutation } from '#/hooks/use-optimistic-mutation'
import { findPossibleDuplicate } from '#/lib/duplicate'
import {
  formatIsoDate,
  defaultDateForMonth,
  parsePositiveAmount,
  todayIso,
} from '#/lib/finance'
import { getErrorMessage, makeMutationErrorHandler } from '#/lib/errors'
import { rememberTransactionDefaults } from '#/lib/transaction-defaults'
import { shouldPromptFundGoal } from '#/lib/savings'
import { soleAccountId } from '#/lib/sole-account'
import {
  emptyLedgerForm,
  formFromTransaction,
  formFromTransferLeg,
  transactionMeta,
  transferBadgeClass,
} from '#/features/ledger/ledger-form-state'
import type {
  LedgerFormState,
  LedgerSaveVars,
} from '#/features/ledger/ledger-form-state'

export type { LedgerFormState, LedgerSaveVars }
export {
  emptyLedgerForm,
  formFromTransaction,
  formFromTransferLeg,
  transactionMeta,
  transferBadgeClass,
}

export function createLedgerDefaults(
  methods: { id: string }[],
  viewingMonth: string | null,
): LedgerFormState {
  const sole = soleAccountId(methods)
  return {
    ...emptyLedgerForm(),
    date: defaultDateForMonth(viewingMonth ?? undefined),
    paymentMethodId: sole ?? '',
  }
}

interface UseLedgerFormArgs {
  listQueryKey: ReturnType<typeof queryKeys.transactionsList>
  filteredCategories: { id: string; name: string }[]
  methods: { id: string; name: string }[]
  settingsCurrency: string
  onFundOffer: (offer: FundGoalOffer) => void
  editing: LedgerTransaction | null
  setSaveError: (error: string | null) => void
  setComposerOpen: (open: boolean) => void
  reset: () => void
  lastSubmittedRef: React.RefObject<LedgerFormState | null>
  onRestoreForm: (values: LedgerFormState) => void
}

export function useLedgerForm({
  listQueryKey,
  filteredCategories,
  methods,
  settingsCurrency,
  onFundOffer,
  editing,
  setSaveError,
  setComposerOpen,
  reset,
  lastSubmittedRef,
  onRestoreForm,
}: UseLedgerFormArgs) {
  const queryClient = useQueryClient()
  const editingRef = useRef(editing)
  editingRef.current = editing

  const saveMutation = useOptimisticMutation<
    LedgerTransaction[],
    LedgerSaveVars,
    { mode: 'edit' | 'create'; id: string }
  >({
    queryClient,
    queryKey: listQueryKey,
    invalidateKeys: afterTransactionWrite,
    mutationFn: async (vars) => {
      const payload = {
        description: vars.description,
        amount: vars.amount,
        type: vars.type,
        date: vars.date,
        categoryId: vars.categoryId,
        paymentMethodId: vars.paymentMethodId,
      }
      if (vars.editingId) {
        await updateTransaction(vars.editingId, payload)
        return { mode: 'edit' as const, id: vars.editingId }
      }
      const row = await createTransaction(payload)
      return { mode: 'create' as const, id: row.id }
    },
    onMutate: (vars) => {
      setSaveError(null)

      const nextRow: LedgerTransaction = {
        id: vars.editingId ?? `temp-${crypto.randomUUID()}`,
        description: vars.description,
        amount: vars.amount,
        type: vars.type,
        date: vars.date,
        categoryId: vars.categoryId,
        category: vars.categoryName,
        paymentMethodId: vars.paymentMethodId,
        paymentMethod: vars.paymentMethodName,
        accountId: vars.paymentMethodId,
        account: vars.paymentMethodName,
        sourceRecurringId: null,
        transferId: null,
        transferDirection: null,
      }

      queryClient.setQueryData<LedgerTransaction[]>(listQueryKey, (current) => {
        const list = current ?? []
        if (vars.editingId) {
          return list.map((row) => (row.id === vars.editingId ? nextRow : row))
        }
        return [nextRow, ...list]
      })

      rememberTransactionDefaults({
        type: vars.type,
        categoryId: vars.categoryId,
        paymentMethodId: vars.paymentMethodId ?? '',
      })

      reset()

      return { tempId: vars.editingId ? null : nextRow.id }
    },
    onSuccess: (result, vars, context) => {
      if (result.mode === 'create' && context?.tempId) {
        queryClient.setQueryData<LedgerTransaction[]>(listQueryKey, (current) =>
          current?.map((row) =>
            row.id === context.tempId ? { ...row, id: result.id } : row,
          ),
        )
      }
      if (result.mode === 'create' && vars.type === 'income') {
        const cachedGoals = queryClient.getQueryData<SavingsGoalRow[]>(
          queryKeys.savingsGoals,
        )
        if (cachedGoals && shouldPromptFundGoal(cachedGoals)) {
          onFundOffer({
            amount: vars.amount,
            categoryId: vars.categoryId,
            currency: settingsCurrency,
            description: vars.description,
          })
        }
      }
      if (result.mode === 'create') {
        const cached =
          queryClient.getQueryData<LedgerTransaction[]>(listQueryKey)
        const dupe = cached
          ? findPossibleDuplicate(cached, {
              description: vars.description,
              amount: vars.amount,
              date: vars.date,
              type: vars.type,
            })
          : null
        if (dupe) {
          void import('sonner').then(({ toast }) => {
            toast.info(
              `Looks like a duplicate of “${dupe.description}” from ${formatIsoDate(dupe.date)}`,
            )
          })
        }
      }
    },
    onError: makeMutationErrorHandler(
      setSaveError,
      'Could not save transaction',
      {
        reopenDialog: () => {
          const draft = lastSubmittedRef.current
          if (draft) onRestoreForm(draft)
          setComposerOpen(true)
        },
      },
    ),
  })

  const deleteMutation = useOptimisticMutation<LedgerTransaction[], string>({
    queryClient,
    queryKey: listQueryKey,
    invalidateKeys: [...afterTransactionWrite, 'transfers'],
    mutationFn: async (id) => {
      await deleteTransaction(id)
    },
    onMutate: (id) => {
      queryClient.setQueryData<LedgerTransaction[]>(listQueryKey, (current) => {
        const peerId = current?.find((row) => row.id === id)?.transferId
        return current?.filter((row) => row.id !== id && row.id !== peerId)
      })
    },
  })

  const transferMutation = useOptimisticMutation<
    LedgerTransaction[],
    {
      editingId: string | null
      fromAccountId: string
      toAccountId: string
      amount: number
      date: string
      description?: string
    }
  >({
    queryClient,
    queryKey: listQueryKey,
    invalidateKeys: [...afterTransactionWrite, 'transfers'],
    mutationFn: async (vars) => {
      if (vars.editingId) {
        await updateTransfer(vars.editingId, {
          fromAccountId: vars.fromAccountId,
          toAccountId: vars.toAccountId,
          amount: vars.amount,
          date: vars.date,
          description: vars.description,
        })
        return
      }
      await createTransfer({
        fromAccountId: vars.fromAccountId,
        toAccountId: vars.toAccountId,
        amount: vars.amount,
        date: vars.date,
        description: vars.description,
      })
    },
    onMutate: () => {
      setSaveError(null)
      reset()
    },
    onError: makeMutationErrorHandler(setSaveError, 'Could not save transfer', {
      reopenDialog: () => {
        const draft = lastSubmittedRef.current
        if (draft) onRestoreForm(draft)
        setComposerOpen(true)
      },
    }),
  })

  async function submitForm(current: LedgerFormState) {
    if (saveMutation.isPending || transferMutation.isPending) return
    lastSubmittedRef.current = current
    const editingRow = editingRef.current
    let amount: number
    try {
      amount = parsePositiveAmount(current.amount)
    } catch (err) {
      setSaveError(
        getErrorMessage(err, 'Enter a valid amount greater than 0'),
      )
      return
    }

    if (current.type === 'transfer') {
      if (!current.fromAccountId || !current.toAccountId) {
        setSaveError('Choose from and to accounts')
        return
      }
      if (current.fromAccountId === current.toAccountId) {
        setSaveError('Choose two different accounts')
        return
      }
      await transferMutation.mutateAsync({
        editingId: editingRow?.id ?? null,
        fromAccountId: current.fromAccountId,
        toAccountId: current.toAccountId,
        amount,
        date: current.date || todayIso(),
        description: current.description.trim() || undefined,
      })
      return
    }

    if (!current.description.trim()) {
      setSaveError('Enter a description and a valid amount')
      return
    }
    if (!current.categoryId) {
      setSaveError('Choose a category')
      return
    }
    const category = filteredCategories.find(
      (item) => item.id === current.categoryId,
    )
    const method = methods.find((item) => item.id === current.paymentMethodId)
    await saveMutation.mutateAsync({
      editingId: editingRow?.id ?? null,
      description: current.description.trim(),
      amount,
      type: current.type,
      date: current.date || todayIso(),
      categoryId: current.categoryId,
      categoryName: category?.name ?? 'Category',
      paymentMethodId: current.paymentMethodId || null,
      paymentMethodName: method?.name ?? null,
    })
  }

  const isSubmitting =
    saveMutation.isPending ||
    deleteMutation.isPending ||
    transferMutation.isPending

  return {
    saveMutation,
    deleteMutation,
    transferMutation,
    submitForm,
    isSubmitting,
  }
}
