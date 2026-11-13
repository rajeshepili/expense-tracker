import { LocalDataCallout } from '#/features/shared/local-data'
import { Button } from '#/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { CurrencyPicker } from '#/features/shared/currency-picker'
import { amountInputMode, amountInputStep } from '#/lib/finance'

type MoneyStepProps = {
  headingId: string
  fromMkt: boolean
  currency: string
  budget: string
  restorePending: boolean
  storageReady?: boolean
  restoreError: string | null
  onCurrencyChange: (value: string) => void
  onBudgetChange: (value: string) => void
  onContinue: () => void
  onBack: () => void
  onRestoreClick: () => void
}

export function MoneyStep({
  headingId,
  fromMkt,
  currency,
  budget,
  restorePending,
  storageReady = true,
  restoreError,
  onCurrencyChange,
  onBudgetChange,
  onContinue,
  onBack,
  onRestoreClick,
}: MoneyStepProps) {
  return (
    <>
      <div className="space-y-2">
        <h1
          id={headingId}
          className="text-pretty text-2xl font-semibold tracking-tight text-foreground"
        >
          Currency & budget
        </h1>
        {fromMkt ? (
          <p className="text-pretty text-sm text-muted-foreground">
            Your ledger will be stored in this browser only.
          </p>
        ) : (
          <p className="text-pretty text-sm text-muted-foreground">
            Choose how amounts appear, and a default monthly budget you can
            change later.
          </p>
        )}
        {fromMkt ? <LocalDataCallout /> : null}
      </div>

      <FieldGroup className="gap-5">
        <Field>
          <FieldLabel htmlFor="onboarding-currency">Currency</FieldLabel>
          <CurrencyPicker
            id="onboarding-currency"
            value={currency}
            onValueChange={onCurrencyChange}
            className="min-h-11"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="onboarding-budget">
            Default monthly budget ({currency})
          </FieldLabel>
          <Input
            id="onboarding-budget"
            name="budget"
            type="number"
            inputMode={amountInputMode(currency)}
            min="0"
            step={amountInputStep(currency, 'budget')}
            autoComplete="off"
            className="min-h-11"
            value={budget}
            onChange={(event) => onBudgetChange(event.target.value)}
          />
        </Field>
      </FieldGroup>

      <div className="flex flex-col gap-3">
        <Button
          size="lg"
          className="pressable min-h-11 w-full"
          onClick={onContinue}
        >
          Continue
        </Button>
        {!fromMkt ? (
          <Button
            type="button"
            variant="ghost"
            className="pressable min-h-11 w-full"
            onClick={onBack}
          >
            Back
          </Button>
        ) : null}
        <button
          type="button"
          className="pressable text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
          disabled={restorePending || !storageReady}
          onClick={onRestoreClick}
        >
          {restorePending
            ? 'Restoring…'
            : !storageReady
              ? 'Preparing storage…'
              : 'Restore a backup instead'}
        </button>
        {restoreError ? (
          <p className="text-sm text-destructive" role="alert">
            {restoreError}
          </p>
        ) : null}
      </div>
    </>
  )
}
