import { LocalDataCallout } from '#/features/shared/local-data'
import { Button } from '#/components/ui/button'

type WelcomeStepProps = {
  headingId: string
  restorePending: boolean
  samplePending: boolean
  /** False while SQLite is still opening (early-paint path). */
  storageReady?: boolean
  restoreError: string | null
  sampleError: string | null
  onContinue: () => void
  onExploreSample: () => void
  onRestoreClick: () => void
}

export function WelcomeStep({
  headingId,
  restorePending,
  samplePending,
  storageReady = true,
  restoreError,
  sampleError,
  onContinue,
  onExploreSample,
  onRestoreClick,
}: WelcomeStepProps) {
  const busy = restorePending || samplePending
  const storageBusy = !storageReady
  return (
    <>
      <div className="space-y-2">
        <h1
          id={headingId}
          className="text-pretty text-2xl font-semibold tracking-tight text-foreground"
        >
          Set up your ledger
        </h1>
        <p className="text-pretty text-sm text-muted-foreground">
          No account or cloud sync. Data stays in this browser.
        </p>
        <LocalDataCallout />
      </div>
      <div className="mt-auto flex flex-col gap-3">
        <Button
          size="lg"
          className="pressable min-h-11 w-full"
          disabled={busy}
          onClick={onContinue}
        >
          Continue
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          className="pressable min-h-11 w-full"
          disabled={busy || storageBusy}
          onClick={onExploreSample}
        >
          {samplePending
            ? 'Loading sample…'
            : storageBusy
              ? 'Preparing storage…'
              : 'Explore with sample data'}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="pressable min-h-11 w-full"
          disabled={busy || storageBusy}
          onClick={onRestoreClick}
        >
          {restorePending
            ? 'Restoring…'
            : storageBusy
              ? 'Preparing storage…'
              : 'Restore a backup'}
        </Button>
        {sampleError ? (
          <p className="text-sm text-destructive" role="alert">
            {sampleError}
          </p>
        ) : null}
        {restoreError ? (
          <p className="text-sm text-destructive" role="alert">
            {restoreError}
          </p>
        ) : null}
      </div>
    </>
  )
}
