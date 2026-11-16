import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ComposerFormModal } from '#/features/shared/composer-form-modal'
import { FieldGroup } from '#/components/ui/field'
import { recordSavingsContribution } from '#/data/repository'
import { getErrorMessage } from '#/lib/errors'
import { money } from '#/lib/finance'
import { composerSubmitState, useAppForm } from '#/lib/form'
import {
  afterSavingsWrite,
  invalidateAfter,
} from '#/lib/query/invalidation'
import { exceedsRemaining, savingsRemaining } from '#/lib/savings'
import {
  contributeFormFromRemaining,
  emptyContributeForm,
  toContributeVars
  
} from '#/lib/savings-form'
import type {ContributeMutationVars} from '#/lib/savings-form';
import type { SavingsGoalRow } from '#/lib/types'

export function ContributeProgressModal({
  goal,
  currency,
  onOpenChange,
}: {
  goal: SavingsGoalRow | null
  currency: string
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const seededGoalId = useRef<string | null>(null)
  const goalRef = useRef(goal)
  goalRef.current = goal
  const remaining = goal ? savingsRemaining(goal) : 0
  const remainingRef = useRef(remaining)
  remainingRef.current = remaining

  const contributeMutation = useMutation({
    mutationFn: async (vars: ContributeMutationVars) => {
      if (exceedsRemaining(vars.amount, vars.remaining)) {
        throw new Error('Amount is more than this goal still needs')
      }
      return recordSavingsContribution(vars.goalId, vars.amount)
    },
    onSuccess: async () => {
      onOpenChange(false)
      await invalidateAfter(queryClient, afterSavingsWrite)
    },
    onError: (err: Error) => {
      setError(getErrorMessage(err, 'Could not add progress'))
    },
  })

  const form = useAppForm({
    defaultValues: emptyContributeForm(),
    onSubmit: async ({ value }) => {
      if (contributeMutation.isPending) return
      const current = goalRef.current
      if (!current) {
        setError('No goal selected')
        return
      }
      setError(null)
      try {
        const vars = toContributeVars(
          value,
          current.id,
          remainingRef.current,
        )
        await contributeMutation.mutateAsync(vars)
        form.reset(emptyContributeForm())
      } catch (err) {
        setError(getErrorMessage(err, 'Could not add progress'))
      }
    },
  })

  useEffect(() => {
    if (!goal) {
      seededGoalId.current = null
      form.reset(emptyContributeForm())
      setError(null)
      return
    }
    if (seededGoalId.current === goal.id) return
    seededGoalId.current = goal.id
    contributeMutation.reset()
    form.reset(contributeFormFromRemaining(savingsRemaining(goal)))
    setError(null)
  }, [goal])

  return (
    <form.Subscribe
      selector={(state) =>
        [state.isDirty, state.canSubmit, state.isSubmitting] as const
      }
    >
      {([_isDirty, canSubmit, isSubmitting]) => {
        const submit = composerSubmitState({
          // Action modal: prefilled remaining amount is valid without edits.
          isDirty: true,
          canSubmit,
          isSubmitting,
          mutationPending: contributeMutation.isPending,
        })
        return (
          <ComposerFormModal
            open={Boolean(goal)}
            onOpenChange={(next) => {
              if (!next) {
                if (contributeMutation.isPending || isSubmitting) return
                contributeMutation.reset()
                setError(null)
                seededGoalId.current = null
                form.reset(emptyContributeForm())
              }
              onOpenChange(next)
            }}
            title="Add progress"
            description={
              goal
                ? `${money(goal.currentAmount, currency)} of ${money(goal.targetAmount, currency)} saved · ${money(remaining, currency)} left.`
                : 'Choose how much to add.'
            }
            pending={submit.pending}
            submitDisabled={submit.submitDisabled || remaining <= 0}
            submitLabel="Add progress"
            pendingLabel="Adding…"
            error={error}
            onSubmit={() => void form.handleSubmit()}
          >
            <FieldGroup className="gap-3 py-1">
              <form.AppField
                name="amount"
                validators={{
                  onChange: ({ value }) => {
                    const trimmed = value.trim()
                    if (!trimmed) return 'Enter an amount greater than 0'
                    const n = Number(trimmed)
                    if (!Number.isFinite(n) || n <= 0) {
                      return 'Enter an amount greater than 0'
                    }
                    return undefined
                  },
                }}
              >
                {(field) => (
                  <field.AmountField
                    label="Amount"
                    id="contribute-amount"
                    currency={currency}
                    kind="contribution"
                    className="min-h-11 md:min-h-9"
                  />
                )}
              </form.AppField>
            </FieldGroup>
          </ComposerFormModal>
        )
      }}
    </form.Subscribe>
  )
}
