import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { SavingsGoalRow } from '#/lib/types'
import {
  createSavingsGoal,
  updateSavingsGoal,
  deleteSavingsGoal,
} from '#/data/repository'
import {
  afterSavingsWrite,
  invalidateAfter,
} from '#/lib/query/invalidation'
import { makeMutationErrorHandler } from '#/lib/errors'

export type SavingsFormState = {
  name: string
  targetAmount: string
  currentAmount: string
  targetDate: string
  categoryId: string
}

export function emptySavingsForm(): SavingsFormState {
  return {
    name: '',
    targetAmount: '',
    currentAmount: '',
    targetDate: '',
    categoryId: '',
  }
}

function formFromGoal(goal: SavingsGoalRow): SavingsFormState {
  return {
    name: goal.name,
    targetAmount: String(goal.targetAmount),
    currentAmount: String(goal.currentAmount),
    targetDate: goal.targetDate ?? '',
    categoryId: goal.categoryId ?? '',
  }
}

interface UseSavingsFormArgs {
  onClose: () => void
  editing: SavingsGoalRow | null
  deleting: SavingsGoalRow | null
  form: SavingsFormState
  setForm: React.Dispatch<React.SetStateAction<SavingsFormState>>
  setComposerOpen: (open: boolean) => void
  setEditing: (goal: SavingsGoalRow | null) => void
  setDeleting: (goal: SavingsGoalRow | null) => void
  setSaveError: (error: string | null) => void
  reset: () => void
}

export function useSavingsForm({
  onClose,
  editing,
  deleting,
  form,
  setForm,
  setComposerOpen,
  setEditing,
  setDeleting,
  setSaveError,
  reset,
}: UseSavingsFormArgs) {
  const queryClient = useQueryClient()

  const createMutation = useMutation({
    mutationFn: async () => {
      await createSavingsGoal({
        name: form.name,
        targetAmount: Number(form.targetAmount),
        currentAmount: form.currentAmount ? Number(form.currentAmount) : 0,
        targetDate: form.targetDate || null,
        categoryId: form.categoryId || null,
      })
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterSavingsWrite)
      onClose()
    },
    onError: makeMutationErrorHandler(setSaveError, 'Could not save goal', {
      reopenDialog: () => setComposerOpen(true),
    }),
  })

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editing) throw new Error('No goal selected')
      await updateSavingsGoal(editing.id, {
        name: form.name,
        targetAmount: Number(form.targetAmount),
        currentAmount: Number(form.currentAmount),
        targetDate: form.targetDate || null,
        categoryId: form.categoryId || null,
      })
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterSavingsWrite)
      onClose()
    },
    onError: makeMutationErrorHandler(setSaveError, 'Could not save goal', {
      reopenDialog: () => setComposerOpen(true),
    }),
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!deleting) throw new Error('No goal selected')
      await deleteSavingsGoal(deleting.id)
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterSavingsWrite)
      setDeleting(null)
      onClose()
    },
    onError: makeMutationErrorHandler(setSaveError, 'Could not delete goal'),
  })

  function openCreate() {
    reset()
    setComposerOpen(true)
  }

  function openEdit(goal: SavingsGoalRow) {
    setEditing(goal)
    setForm(formFromGoal(goal))
    setComposerOpen(true)
  }

  function handleSubmit() {
    setSaveError(null)
    if (editing) updateMutation.mutate()
    else createMutation.mutate()
  }

  const isSubmitting =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending

  return {
    createMutation,
    updateMutation,
    deleteMutation,
    openCreate,
    openEdit,
    handleSubmit,
    isSubmitting,
  }
}
