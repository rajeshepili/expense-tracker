import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, getRouteApi } from '@tanstack/react-router'
import { Plus, Target } from 'lucide-react'
import { ComposerFormModal } from '#/features/shared/composer-form-modal'
import { ConfirmDeleteDialog } from '#/features/shared/confirm-delete-dialog'
import { ContributeProgressModal } from '#/features/savings/contribute-progress-modal'
import { GoalComposerFields } from '#/features/savings/goal-composer-fields'
import { GoalDetailSheet } from '#/features/savings/goal-detail-sheet'
import { Button } from '#/components/ui/button'
import { EmptyState } from '#/components/layout/empty-state'
import { PageHeader } from '#/components/layout/page-header'
import { PageError, PageLoading } from '#/components/layout/page-query-state'
import { PageShell } from '#/components/layout/page-shell'
import {
  CompletedGoalRow,
  SavingsGoalCard,
} from '#/features/savings/savings-goal-card'
import {
  createSavingsGoal,
  deleteSavingsGoal,
  updateSavingsGoal,
} from '#/data/repository'
import { getErrorMessage, makeMutationErrorHandler } from '#/lib/errors'
import { useComposer } from '#/hooks/use-composer'
import { composerSubmitState, useAppForm } from '#/lib/form'
import { motion } from '#/lib/motion'
import {
  afterSavingsWrite,
  invalidateAfter,
} from '#/lib/query/invalidation'
import {
  emptySavingsForm,
  formFromGoal,
  toSavingsGoalVars
  
} from '#/lib/savings-form'
import type {SavingsGoalMutationVars} from '#/lib/savings-form';
import { useSavingsList } from '#/lib/savings-list'
import type { SavingsGoalRow } from '#/lib/types'

const routeApi = getRouteApi('/savings')

export function SavingsScreen() {
  const navigate = useNavigate({ from: '/savings' })
  const { new: openNew } = routeApi.useSearch()
  const queryClient = useQueryClient()
  const {
    goals,
    activeGoals,
    completedGoals,
    currency,
    incomeCategories,
    isLoading,
    isError,
    errorMessage,
    retry,
  } = useSavingsList()

  const [deleting, setDeleting] = useState<SavingsGoalRow | null>(null)
  const [contributing, setContributing] = useState<SavingsGoalRow | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const {
    editing,
    composerOpen,
    saveError,
    setSaveError,
    openCreate,
    openEdit,
    reset,
    bindOpenChange,
  } = useComposer<SavingsGoalRow>()
  const editingRef = useRef(editing)
  editingRef.current = editing

  const detailItem = useMemo(
    () => (detailId ? (goals.find((goal) => goal.id === detailId) ?? null) : null),
    [detailId, goals],
  )
  const detailCompleted = Boolean(
    detailItem && completedGoals.some((goal) => goal.id === detailItem.id),
  )

  const categoryOptions = useMemo(
    () =>
      incomeCategories.map((row) => ({
        value: row.id,
        label: row.name,
      })),
    [incomeCategories],
  )

  const saveMutation = useMutation({
    mutationFn: async (vars: SavingsGoalMutationVars) => {
      if (vars.editingId) {
        await updateSavingsGoal(vars.editingId, {
          name: vars.name,
          targetAmount: vars.targetAmount,
          currentAmount: vars.currentAmount,
          targetDate: vars.targetDate,
          categoryId: vars.categoryId,
        })
      } else {
        await createSavingsGoal({
          name: vars.name,
          targetAmount: vars.targetAmount,
          currentAmount: vars.currentAmount,
          targetDate: vars.targetDate,
          categoryId: vars.categoryId,
        })
      }
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterSavingsWrite)
    },
    onError: makeMutationErrorHandler(setSaveError, 'Could not save goal'),
  })

  const form = useAppForm({
    defaultValues: emptySavingsForm(),
    onSubmit: async ({ value }) => {
      if (saveMutation.isPending) return
      setSaveError(null)
      try {
        const vars = toSavingsGoalVars(value, editingRef.current?.id ?? null)
        await saveMutation.mutateAsync(vars)
        form.reset(emptySavingsForm())
        reset()
      } catch (error) {
        setSaveError(getErrorMessage(error, 'Could not save goal'))
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!deleting) throw new Error('No goal selected')
      await deleteSavingsGoal(deleting.id)
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterSavingsWrite)
      setDeleting(null)
      setDeleteError(null)
    },
    onError: makeMutationErrorHandler(setDeleteError, 'Could not delete goal'),
  })

  function handleOpenCreate() {
    saveMutation.reset()
    form.reset(emptySavingsForm())
    openCreate()
  }

  function handleOpenEdit(goal: SavingsGoalRow) {
    saveMutation.reset()
    form.reset(formFromGoal(goal))
    openEdit(goal)
  }

  useEffect(() => {
    if (!openNew) return
    let cancelled = false
    void (async () => {
      void motion.openOverlay('modal')
      if (cancelled) {
        motion.closeOverlay('modal')
        return
      }
      handleOpenCreate()
      void navigate({ search: {}, replace: true })
    })()
    return () => {
      cancelled = true
    }
  }, [openNew])

  if (isLoading) {
    return <PageLoading label="Loading savings goals…" variant="savings" />
  }

  if (isError) {
    return (
      <PageError
        title="Could not load goals"
        message={errorMessage}
        onRetry={retry}
      />
    )
  }

  return (
    <PageShell scroll="page">
      <PageHeader
        title="Goals"
        description="Savings targets you are working toward, plus optional deadlines."
        actions={
          <form.Subscribe
            selector={(state) =>
              [
                state.isDirty,
                state.canSubmit,
                state.isSubmitting,
              ] as const
            }
          >
            {([isDirty, canSubmit, isSubmitting]) => {
              const submit = composerSubmitState({
                isDirty,
                canSubmit,
                isSubmitting,
                mutationPending: saveMutation.isPending,
              })
              return (
                <ComposerFormModal
                  open={composerOpen}
                  onOpenChange={bindOpenChange(() => saveMutation.reset(), {
                    blockWhilePending: () =>
                      saveMutation.isPending || isSubmitting,
                  })}
                  trigger={
                    <Button size="sm" onClick={handleOpenCreate}>
                      <Plus data-icon="inline-start" />
                      Add goal
                    </Button>
                  }
                  title={editing ? 'Edit savings goal' : 'Add savings goal'}
                  description="Set a target amount and optional deadline. Link an income category to get prompted when you record matching income."
                  pending={submit.pending}
                  submitDisabled={submit.submitDisabled}
                  submitTitle={submit.submitTitle}
                  error={saveError}
                  onSubmit={() => void form.handleSubmit()}
                >
                  <GoalComposerFields
                    form={form}
                    currency={currency}
                    categoryOptions={categoryOptions}
                  />
                </ComposerFormModal>
              )
            }}
          </form.Subscribe>
        }
      />

      {goals.length === 0 ? (
        <EmptyState
          icon={<Target />}
          title="No savings goals yet"
          description={
            <>
              <p className="mb-2">Set a target amount and optional deadline.</p>
              <p className="text-xs text-muted-foreground">
                Link an income category to get prompted when you record matching
                income.
              </p>
            </>
          }
          action={
            <Button
              size="sm"
              onClick={handleOpenCreate}
              className="w-full sm:w-auto"
            >
              <Plus data-icon="inline-start" />
              Add goal
            </Button>
          }
        />
      ) : (
        <>
          {activeGoals.length > 0 ? (
            <div className="space-y-3">
              {activeGoals.map((goal) => (
                <SavingsGoalCard
                  key={goal.id}
                  goal={goal}
                  currency={currency}
                  onOpen={(row) => setDetailId(row.id)}
                />
              ))}
            </div>
          ) : null}
          {completedGoals.length > 0 ? (
            <div className="space-y-2">
              {completedGoals.map((goal) => (
                <CompletedGoalRow
                  key={goal.id}
                  goal={goal}
                  onOpen={(row) => setDetailId(row.id)}
                />
              ))}
            </div>
          ) : null}
        </>
      )}

      <GoalDetailSheet
        item={detailItem}
        open={detailId !== null}
        onOpenChange={(open) => {
          if (!open) setDetailId(null)
        }}
        currency={currency}
        completed={detailCompleted}
        onContribute={setContributing}
        onEdit={handleOpenEdit}
        onDelete={(goal) => {
          deleteMutation.reset()
          setDeleteError(null)
          setDeleting(goal)
        }}
      />

      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null)
            setDeleteError(null)
            deleteMutation.reset()
          }
        }}
        title={`Delete “${deleting?.name ?? 'goal'}”?`}
        description="This savings goal will be removed. This cannot be undone."
        pending={deleteMutation.isPending}
        error={deleteError}
        onConfirm={() => deleteMutation.mutate()}
      />

      <ContributeProgressModal
        goal={contributing}
        currency={currency}
        onOpenChange={(open) => {
          if (!open) setContributing(null)
        }}
      />
    </PageShell>
  )
}
