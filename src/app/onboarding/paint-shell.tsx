import { APP_NAME } from '#/lib/brand'

/**
 * Sync Suspense fallback for first-run — paints the LCP h1 before the wizard
 * chunk evaluates. Keep layout aligned with WelcomeStep to avoid CLS.
 */
export function OnboardingPaintShell() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 pb-10 pt-[max(1rem,var(--safe-top))]">
      <header className="flex items-center justify-between gap-3 py-3">
        <span className="brand-wordmark text-sm font-semibold tracking-tight text-foreground">
          {APP_NAME}
        </span>
        {/* ModeToggle slot — same footprint, filled when wizard chunk loads. */}
        <span className="inline-block size-9" aria-hidden />
      </header>
      <p className="mb-4 text-xs text-muted-foreground">Step 1 of 4</p>
      <div className="flex flex-1 flex-col gap-6">
        <div className="space-y-2">
          <h1 className="text-pretty text-2xl font-semibold tracking-tight text-foreground">
            Set up your ledger
          </h1>
          <p className="text-pretty text-sm text-muted-foreground">
            No account or cloud sync. Data stays in this browser.
          </p>
        </div>
        <div className="mt-auto flex flex-col gap-3">
          <span className="inline-flex h-11 w-full items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground opacity-80">
            Continue
          </span>
          <span className="inline-flex h-11 w-full items-center justify-center rounded-md bg-secondary text-sm font-medium text-secondary-foreground opacity-80">
            Explore with sample data
          </span>
          <span className="inline-flex h-11 w-full items-center justify-center rounded-md border border-border text-sm font-medium opacity-80">
            Restore a backup
          </span>
        </div>
      </div>
    </div>
  )
}
