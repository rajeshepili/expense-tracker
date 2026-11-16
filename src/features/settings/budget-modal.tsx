import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { ComposerFormModal } from '#/features/shared/composer-form-modal'
import { Button } from '#/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import {
  clearMonthBudget,
  getOverview,
  setMonthBudget,
  updateSettings,
} from '#/data/repository'
import {
  amountInputMode,
  amountInputStep,
  currencyLabel,
  formatYearMonth,
} from '#/lib/finance'
import { getErrorMessage } from '#/lib/errors'
import { composerSubmitState, fieldErrorText, useAppForm } from '#/lib/form'
import {
  afterSettingsWrite,
  invalidateAfter,
} from '#/lib/query/invalidation'
import { queryKeys } from '#/lib/query/keys'
import {
  emptyBudgetForm,
  formFromOverview,
  shouldClearMonthBudget,
  toBudgetVars
  
} from './budget-form'
import type {BudgetMutationVars} from './budget-form';

export function BudgetModal({
  open,
  onOpenChange,
  yearMonth,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  yearMonth: string
}) {
  const queryClient = useQueryClient()
  const [saveError, setSaveError] = useState<string | null>(null)
  const seededOpen = useRef(false)
  const yearMonthRef = useRef(yearMonth)
  yearMonthRef.current = yearMonth

  const overviewQuery = useQuery({
    queryKey: queryKeys.overviewMonth(yearMonth),
    queryFn: async () => {
      const overview = await getOverview(yearMonth)
      queryClient.setQueryData(queryKeys.settings, overview.settings)
      return overview
    },
    enabled: open,
  })

  const monthBudget = overviewQuery.data?.monthBudget
  const monthLabel = formatYearMonth(yearMonth)
  const isCustom = Boolean(monthBudget?.isCustom)
  const overviewYearMonth = overviewQuery.data?.monthBudget.yearMonth
  const overviewYearMonthRef = useRef(overviewYearMonth)
  overviewYearMonthRef.current = overviewYearMonth

  const settingsMutation = useMutation({
    mutationFn: async (vars: BudgetMutationVars) => {
      await updateSettings({
        budget: vars.defaultBudget,
        currency: vars.currency,
      })
      if (shouldClearMonthBudget(vars)) {
        await clearMonthBudget(vars.yearMonth)
      } else {
        await setMonthBudget(vars.yearMonth, vars.monthBudget)
      }
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterSettingsWrite)
      onOpenChange(false)
    },
  })

  const revertMonthMutation = useMutation({
    mutationFn: async (targetYearMonth: string) => {
      await clearMonthBudget(targetYearMonth)
    },
    onSuccess: async () => {
      await invalidateAfter(queryClient, afterSettingsWrite)
    },
  })
  const settingsPendingRef = useRef(false)
  const revertPendingRef = useRef(false)
  settingsPendingRef.current = settingsMutation.isPending
  revertPendingRef.current = revertMonthMutation.isPending

  const form = useAppForm({
    defaultValues: emptyBudgetForm(),
    onSubmit: async ({ value }) => {
      if (settingsPendingRef.current || revertPendingRef.current) return
      setSaveError(null)
      try {
        const targetYearMonth = overviewYearMonthRef.current ?? yearMonthRef.current
        if (!targetYearMonth) {
          throw new Error('Could not resolve the current month')
        }
        const vars = toBudgetVars(value, targetYearMonth)
        await settingsMutation.mutateAsync(vars)
        form.reset(emptyBudgetForm())
      } catch (error) {
        setSaveError(getErrorMessage(error, 'Could not save settings'))
      }
    },
  })

  useEffect(() => {
    if (!open) {
      seededOpen.current = false
      return
    }
    if (seededOpen.current || !monthBudget || !overviewQuery.data) return
    seededOpen.current = true
    settingsMutation.reset()
    revertMonthMutation.reset()
    setSaveError(null)
    form.reset(
      formFromOverview({
        currency: overviewQuery.data.settings.currency,
        defaultBudget: monthBudget.defaultBudget,
        monthBudget: monthBudget.budget,
      }),
    )
  }, [open, monthBudget, overviewQuery.data])

  const error =
    saveError ??
    (settingsMutation.isError
      ? getErrorMessage(settingsMutation.error, 'Could not save settings')
      : null) ??
    (revertMonthMutation.isError
      ? getErrorMessage(revertMonthMutation.error, 'Could not revert budget')
      : null)

  const eitherPending =
    settingsMutation.isPending || revertMonthMutation.isPending

  return (
    <form.Subscribe
      selector={(state) =>
        [
          state.isDirty,
          state.canSubmit,
          state.isSubmitting,
          state.values.defaultBudget,
          state.values.monthBudget,
          state.values.currency,
        ] as const
      }
    >
      {([
        isDirty,
        canSubmit,
        isSubmitting,
        defaultBudgetDraft,
        monthBudgetDraft,
        currencyDraft,
      ]) => {
        const submit = composerSubmitState({
          isDirty,
          canSubmit,
          isSubmitting,
          mutationPending: eitherPending,
        })
        const showRevert =
          isCustom || monthBudgetDraft !== defaultBudgetDraft
        return (
          <ComposerFormModal
            open={open}
            onOpenChange={(next) => {
              if (!next && (eitherPending || isSubmitting)) return
              onOpenChange(next)
              if (!next) {
                settingsMutation.reset()
                revertMonthMutation.reset()
                setSaveError(null)
                seededOpen.current = false
                form.reset(emptyBudgetForm())
              }
            }}
            title="Budget & currency"
            description={`Set a default monthly budget, or a one-off amount for ${monthLabel}. Percentages use this month’s budget.`}
            pending={submit.pending}
            submitDisabled={submit.submitDisabled || overviewQuery.isPending}
            submitTitle={submit.submitTitle}
            error={error}
            onSubmit={() => void form.handleSubmit()}
            contentClassName="sm:max-w-lg"
          >
            <FieldGroup className="gap-4 py-2">
              <form.AppField name="currency">
                {(field) => (
                  <field.CurrencyField
                    label="Currency"
                    id="display-currency"
                  />
                )}
              </form.AppField>
              <form.AppField
                name="defaultBudget"
                validators={{
                  onChange: ({ value }) => {
                    const trimmed = value.trim()
                    if (!trimmed) {
                      return 'Enter a valid default budget (0 or more)'
                    }
                    const n = Number(trimmed)
                    if (!Number.isFinite(n) || n < 0) {
                      return 'Enter a valid default budget (0 or more)'
                    }
                    return undefined
                  },
                }}
              >
                {(field) => (
                  <field.AmountField
                    label={`Default monthly budget (${currencyLabel(currencyDraft)})`}
                    id="default-budget"
                    currency={currencyDraft}
                    kind="budget"
                    description={
                      <FieldDescription>
                        Used every month unless you set a custom amount below.
                      </FieldDescription>
                    }
                  />
                )}
              </form.AppField>
              <form.AppField
                name="monthBudget"
                validators={{
                  onChange: ({ value }) => {
                    const trimmed = value.trim()
                    if (!trimmed) {
                      return 'Enter a valid budget for this month (0 or more)'
                    }
                    const n = Number(trimmed)
                    if (!Number.isFinite(n) || n < 0) {
                      return 'Enter a valid budget for this month (0 or more)'
                    }
                    return undefined
                  },
                }}
              >
                {(field) => {
                  const showError =
                    field.state.meta.isTouched && !field.state.meta.isValid
                  const fieldError = showError
                    ? fieldErrorText(field.state.meta.errors)
                    : null
                  return (
                    <Field data-invalid={fieldError ? true : undefined}>
                      <div className="flex items-center justify-between gap-2">
                        <FieldLabel htmlFor="month-budget">
                          This month’s budget · {monthLabel}
                        </FieldLabel>
                        {showRevert ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() => {
                              form.setFieldValue(
                                'monthBudget',
                                defaultBudgetDraft,
                              )
                              if (isCustom && overviewYearMonth) {
                                revertMonthMutation.mutate(overviewYearMonth)
                              }
                            }}
                            disabled={eitherPending || isSubmitting}
                          >
                            <RotateCcw data-icon="inline-start" />
                            Use default
                          </Button>
                        ) : null}
                      </div>
                      <Input
                        id="month-budget"
                        name={field.name}
                        type="number"
                        inputMode={amountInputMode(currencyDraft)}
                        step={amountInputStep(currencyDraft, 'budget')}
                        min={0}
                        autoComplete="off"
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) =>
                          field.handleChange(event.target.value)
                        }
                      />
                      <FieldDescription>
                        {isCustom
                          ? `Custom for ${monthLabel}.`
                          : 'Matches your default until you change it.'}
                      </FieldDescription>
                      {fieldError ? (
                        <FieldError>{fieldError}</FieldError>
                      ) : null}
                    </Field>
                  )
                }}
              </form.AppField>
            </FieldGroup>
          </ComposerFormModal>
        )
      }}
    </form.Subscribe>
  )
}
