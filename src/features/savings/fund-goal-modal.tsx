import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ComposerFormModal } from '#/features/shared/composer-form-modal'
import { FieldGroup } from '#/components/ui/field'
import { listSavingsGoals, recordSavingsContribution } from '#/data/repository'
import { getErrorMessage } from '#/lib/errors'
import { money } from '#/lib/finance'
import { composerSubmitState, useAppForm } from '#/lib/form'
import {
  afterSavingsWrite,
  invalidateAfter,
} from '#/lib/query/invalidation'
import { queryKeys } from '#/lib/query/keys'
import {
  defaultContributionAmount,
  exceedsRemaining,
  findRankedGoal,
  rankOpenSavingsGoals,
} from '#/lib/savings'
import type { RankedSavingsGoal } from '#/lib/savings'
import {
  emptyFundGoalForm,
  toFundGoalVars
  
} from '#/lib/savings-form'
import type {FundGoalMutationVars} from '#/lib/savings-form';
import type { SavingsGoalRow } from '#/lib/types'

export type FundGoalOffer = {
  amount: number
  categoryId: string
  currency: string
  description: string
}

function offerKey(offer: FundGoalOffer) {
  return `${offer.amount}\0${offer.categoryId}\0${offer.currency}\0${offer.description}`
}

function amountForRanked(incomeAmount: number, ranked: RankedSavingsGoal) {
  return String(defaultContributionAmount(incomeAmount, ranked.remaining))
}

export function FundGoalModal({
  offer,
  onOpenChange,
}: {
  offer: FundGoalOffer | null
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const seededOfferKey = useRef<string | null>(null)
  const rankedRef = useRef<RankedSavingsGoal[]>([])
  const offerRef = useRef(offer)
  offerRef.current = offer

  const goalsQuery = useQuery({
    queryKey: queryKeys.savingsGoals,
    queryFn: listSavingsGoals,
    enabled: Boolean(offer),
  })

  const categoryId = offer?.categoryId ?? ''
  const ranked = useMemo(
    () =>
      offer ? rankOpenSavingsGoals(goalsQuery.data ?? [], categoryId) : [],
    [goalsQuery.data, offer, categoryId],
  )
  rankedRef.current = ranked

  const fundMutation = useMutation({
    mutationFn: async (vars: FundGoalMutationVars) => {
      if (exceedsRemaining(vars.amount, vars.remaining)) {
        throw new Error('Amount is more than this goal still needs')
      }
      return recordSavingsContribution(vars.goalId, vars.amount)
    },
    onSuccess: async (result, vars) => {
      queryClient.setQueryData<SavingsGoalRow[]>(
        queryKeys.savingsGoals,
        (current) =>
          current?.map((goal) =>
            goal.id === vars.goalId
              ? { ...goal, currentAmount: result.currentAmount }
              : goal,
          ),
      )
      onOpenChange(false)
      await invalidateAfter(queryClient, afterSavingsWrite)
    },
    onError: (err: Error) => {
      setError(getErrorMessage(err, 'Could not add to goal'))
    },
  })

  const form = useAppForm({
    defaultValues: emptyFundGoalForm(),
    onSubmit: async ({ value }) => {
      if (fundMutation.isPending) return
      setError(null)
      const selected =
        findRankedGoal(rankedRef.current, value.goalId) ??
        rankedRef.current[0] ??
        null
      if (!selected) {
        setError('Choose a savings goal')
        return
      }
      try {
        const vars = toFundGoalVars(value, selected.remaining)
        await fundMutation.mutateAsync(vars)
        form.reset(emptyFundGoalForm())
      } catch (err) {
        setError(getErrorMessage(err, 'Could not add to goal'))
      }
    },
  })

  const open = Boolean(offer) && ranked.length > 0
  const currency = offer?.currency ?? 'USD'
  const topRanked = ranked[0] ?? null
  const currentOfferKey = offer ? offerKey(offer) : null

  useEffect(() => {
    if (!offer || !currentOfferKey) {
      seededOfferKey.current = null
      form.reset(emptyFundGoalForm())
      setError(null)
      return
    }

    if (!topRanked) {
      if (!goalsQuery.isPending && !goalsQuery.isFetching) {
        onOpenChange(false)
      }
      return
    }

    if (seededOfferKey.current === currentOfferKey) return
    seededOfferKey.current = currentOfferKey
    fundMutation.reset()
    form.reset({
      goalId: topRanked.goal.id,
      amount: amountForRanked(offer.amount, topRanked),
    })
    setError(null)
  }, [
    offer,
    currentOfferKey,
    topRanked,
    goalsQuery.isPending,
    goalsQuery.isFetching,
    onOpenChange,
  ])

  const goalOptions = useMemo(
    () =>
      ranked.map(({ goal, remaining, categoryMatch }) => ({
        value: goal.id,
        label: `${goal.name}${categoryMatch ? ' · matching category' : ''} · ${money(remaining, currency)} left`,
      })),
    [ranked, currency],
  )

  return (
    <form.Subscribe
      selector={(state) =>
        [
          state.canSubmit,
          state.isSubmitting,
          state.values.goalId,
        ] as const
      }
    >
      {([canSubmit, isSubmitting, goalId]) => {
        const selected =
          ranked.length === 0
            ? null
            : goalId
              ? (findRankedGoal(ranked, goalId) ?? ranked[0])
              : ranked[0]
        const submit = composerSubmitState({
          // Action modal: prefilled amount is valid to submit without edits.
          isDirty: true,
          canSubmit,
          isSubmitting,
          mutationPending: fundMutation.isPending,
        })
        return (
          <ComposerFormModal
            open={open}
            onOpenChange={(next) => {
              if (!next) {
                if (fundMutation.isPending || isSubmitting) return
                fundMutation.reset()
                setError(null)
                seededOfferKey.current = null
                form.reset(emptyFundGoalForm())
              }
              onOpenChange(next)
            }}
            title="Add income to a savings goal?"
            description={
              offer
                ? `You just recorded ${money(offer.amount, offer.currency)}${
                    offer.description ? ` for “${offer.description}”` : ''
                  }. Put some of it toward a goal.`
                : 'Put some of this income toward a goal.'
            }
            pending={submit.pending}
            submitDisabled={submit.submitDisabled || !selected}
            submitLabel="Add to goal"
            pendingLabel="Adding…"
            cancelLabel="Skip"
            error={error}
            onSubmit={() => void form.handleSubmit()}
          >
            <FieldGroup className="gap-3 py-1">
              <form.AppField
                name="goalId"
                listeners={{
                  onChange: ({ value }) => {
                    const currentOffer = offerRef.current
                    if (!currentOffer) return
                    const item = findRankedGoal(rankedRef.current, value)
                    if (item) {
                      form.setFieldValue(
                        'amount',
                        amountForRanked(currentOffer.amount, item),
                      )
                    }
                    setError(null)
                  },
                }}
              >
                {(field) => (
                  <field.SelectField
                    label="Goal"
                    id="fund-goal"
                    className="min-h-11 w-full md:min-h-9"
                    options={goalOptions}
                    placeholder="Choose goal"
                  />
                )}
              </form.AppField>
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
                    id="fund-amount"
                    currency={currency}
                    kind="contribution"
                    className="min-h-11 md:min-h-9"
                  />
                )}
              </form.AppField>
              {selected ? (
                <p className="text-xs text-muted-foreground">
                  {money(selected.goal.currentAmount, currency)} of{' '}
                  {money(selected.goal.targetAmount, currency)} saved
                  {selected.goal.category
                    ? ` · ${selected.goal.category}`
                    : ''}
                  .
                </p>
              ) : null}
            </FieldGroup>
          </ComposerFormModal>
        )
      }}
    </form.Subscribe>
  )
}
