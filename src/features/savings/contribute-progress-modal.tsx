import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ComposerFormModal } from '#/features/shared/composer-form-modal'
import { Field, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { recordSavingsContribution } from '#/data/repository'
import { getErrorMessage } from '#/lib/errors'
import {
  amountInputMode,
  amountInputStep,
  money,
  parsePositiveAmount,
} from '#/lib/finance'
import {
  afterSavingsWrite,
  invalidateAfter,
} from '#/lib/query/invalidation'
import { exceedsRemaining, savingsRemaining } from '#/lib/savings'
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
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const remaining = goal ? savingsRemaining(goal) : 0

  useEffect(() => {
    if (!goal) {
      setAmount('')
      setError(null)
      return
    }
    setAmount(remaining > 0 ? String(remaining) : '')
    setError(null)
  }, [goal, remaining])

  const contributeMutation = useMutation({
    mutationFn: async (value: number) => {
      if (!goal) throw new Error('No goal selected')
      if (exceedsRemaining(value, remaining)) {
        throw new Error('Amount is more than this goal still needs')
      }
      return recordSavingsContribution(goal.id, value)
    },
    onSuccess: async () => {
      onOpenChange(false)
      await invalidateAfter(queryClient, afterSavingsWrite)
    },
    onError: (err: Error) => {
      setError(getErrorMessage(err, 'Could not add progress'))
    },
  })

  function submit() {
    let value: number
    try {
      value = parsePositiveAmount(amount)
    } catch (err) {
      setError(getErrorMessage(err, 'Enter an amount greater than 0'))
      return
    }
    if (exceedsRemaining(value, remaining)) {
      setError('Amount is more than this goal still needs')
      return
    }
    contributeMutation.mutate(value)
  }

  return (
    <ComposerFormModal
      open={Boolean(goal)}
      onOpenChange={(next) => {
        if (!next) {
          contributeMutation.reset()
          setError(null)
        }
        onOpenChange(next)
      }}
      title="Add progress"
      description={
        goal
          ? `${money(goal.currentAmount, currency)} of ${money(goal.targetAmount, currency)} saved · ${money(remaining, currency)} left.`
          : 'Choose how much to add.'
      }
      pending={contributeMutation.isPending}
      submitDisabled={remaining <= 0}
      submitLabel="Add progress"
      pendingLabel="Adding…"
      error={error}
      onSubmit={submit}
    >
      <div className="grid gap-3 py-1">
        <Field>
          <FieldLabel htmlFor="contribute-amount">Amount</FieldLabel>
          <Input
            id="contribute-amount"
            type="number"
            inputMode={amountInputMode(currency)}
            min="0.01"
            step={amountInputStep(currency, 'contribution')}
            className="min-h-11 md:min-h-9"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value)
              setError(null)
            }}
          />
        </Field>
      </div>
    </ComposerFormModal>
  )
}
