import { lazy, Suspense, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '#/components/ui/button'
import {
  FirstLoadScreen,
  useFirstLoadController,
} from '#/components/ui/loader'
import { OnboardingPaintShell } from '#/app/onboarding/paint-shell'
import { peekLikelyNeedsOnboarding } from '#/db/first-run'
import { APP_NAME } from '#/lib/brand'
import { checkModeConsistency, redirectForCurrentRoute } from '#/lib/site-mode'
import { queryKeys } from '#/lib/query/keys'

const OnboardingScreen = lazy(() =>
  import('#/app/onboarding').then((m) => ({ default: m.OnboardingScreen })),
)

type GateState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'mode-mismatch'; message: string }
  | { status: 'onboarding' }
  | { status: 'ready' }

function messageOf(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Something went wrong while starting up.'
}

function gateCaption(status: GateState['status']) {
  if (status === 'onboarding') return 'Almost ready…'
  if (status === 'ready') return 'Ready'
  return 'Loading…'
}

export function AppGate({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<GateState>({ status: 'loading' })
  const [storageReady, setStorageReady] = useState(false)
  /** Returning-user path only — first-run skips the brand sheet so the wizard h1 is LCP. */
  const [gateArmed, setGateArmed] = useState(false)
  const bootReady =
    state.status === 'ready' || state.status === 'onboarding'
  const firstLoad = useFirstLoadController({
    bootReady,
    active: gateArmed,
  })

  // Client redirect fallback (previews / portless).
  useEffect(() => {
    const consistency = checkModeConsistency(window.location.hostname)
    if (!consistency.ok) {
      console.error(consistency.message)
      setState({ status: 'mode-mismatch', message: consistency.message })
      return
    }

    const redirect = redirectForCurrentRoute(window.location.pathname, {
      hostname: window.location.hostname,
    })
    if (!redirect) return
    // 150ms opacity cross-fade before the cross-host handoff (PRM: none).
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduce) {
      document.documentElement.style.transition = 'opacity 150ms ease-out'
      document.documentElement.style.opacity = '0'
      const t = window.setTimeout(() => window.location.assign(redirect), 150)
      return () => window.clearTimeout(t)
    }
    window.location.assign(redirect)
  }, [])

  useEffect(() => {
    let cancelled = false

    const init = async () => {
      try {
        // Kick the onboarding chunk while we peek OPFS (before WASM).
        void import('#/app/onboarding')

        void (async () => {
          try {
            if (navigator.storage?.persist) {
              const already = (await navigator.storage.persisted?.()) ?? false
              if (!already) await navigator.storage.persist()
            }
          } catch {
            // non-fatal
          }
        })()

        const hint = await peekLikelyNeedsOnboarding()
        if (cancelled) return

        // First-run / wiped OPFS: paint onboarding before SQLite opens — no brand sheet.
        if (hint === 'onboarding') {
          queryClient.setQueryData(queryKeys.onboarding, true)
          setState({ status: 'onboarding' })
        } else {
          // DB file present (or OPFS unavailable): keep the sheet up while WASM opens.
          setGateArmed(true)
        }

        // DB module (schema/migrations) loads after the first-run paint decision.
        const { warmDatabase } = await import('#/db/index')
        warmDatabase()
        const { bootstrapApp } = await import('#/data/repo/db')
        const { needsOnboarding } = await bootstrapApp()
        if (cancelled) return

        setStorageReady(true)
        queryClient.setQueryData(queryKeys.onboarding, needsOnboarding)
        if (!needsOnboarding) {
          const [{ currentYearMonth }, { getOverview }] = await Promise.all([
            import('#/lib/finance'),
            import('#/data/repo/overview'),
          ])
          const yearMonth = currentYearMonth()
          void queryClient.query({
            queryKey: queryKeys.overviewMonth(yearMonth),
            queryFn: async () => {
              const overview = await getOverview(yearMonth)
              queryClient.setQueryData(queryKeys.settings, overview.settings)
              return overview
            },
          })
        }
        setState(
          needsOnboarding ? { status: 'onboarding' } : { status: 'ready' },
        )

        void import('#/data/repo/transfers')
          .then(({ repairOrphanTransfers }) => repairOrphanTransfers())
          .catch(() => {})
      } catch (error: unknown) {
        if (!cancelled) {
          setState({ status: 'error', message: messageOf(error) })
        }
      }
    }

    init()

    return () => {
      cancelled = true
    }
  }, [queryClient])

  // First-run: drop the sheet so onboarding can be FCP+LCP (not covered by opaque gate).
  useEffect(() => {
    if (state.status !== 'onboarding') return
    firstLoad.dismiss()
  }, [state.status, firstLoad.dismiss])

  useEffect(() => {
    if (state.status !== 'ready') return
    let cancelled = false
    const run = () => {
      if (cancelled) return
      import('#/lib/notifications').then((m) => {
        void m.scheduleBillReminders().catch(() => {})
      })
    }
    run()
    const onVisible = () => {
      if (document.visibilityState === 'visible') run()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [state.status])

  if (state.status === 'mode-mismatch') {
    return (
      <main
        id="main"
        className="mx-auto flex h-dvh w-full max-w-6xl flex-col items-center justify-center gap-3 p-6 text-center"
        role="alert"
        data-testid="mode-mismatch"
      >
        <p className="brand-wordmark text-base font-semibold tracking-tight">
          {APP_NAME}
        </p>
        <p className="text-sm font-medium">Wrong host for this build</p>
        <p className="max-w-md text-sm text-muted-foreground">
          {state.message}
        </p>
        <p className="max-w-md text-xs text-muted-foreground">
          Check Vercel project env: marketing host needs{' '}
          <code className="rounded bg-muted px-1">
            VITE_SITE_MODE=marketing
          </code>
          , app host needs{' '}
          <code className="rounded bg-muted px-1">VITE_SITE_MODE=app</code>.
        </p>
      </main>
    )
  }

  if (state.status === 'error') {
    return (
      <main
        id="main"
        className="mx-auto flex h-dvh w-full max-w-6xl flex-col items-center justify-center gap-3 p-6 text-center"
        role="alert"
      >
        <p className="brand-wordmark text-base font-semibold tracking-tight">
          {APP_NAME}
        </p>
        <p className="text-sm font-medium">Couldn’t get started</p>
        <p className="text-sm text-muted-foreground">{state.message}</p>
        <p className="max-w-md text-xs text-muted-foreground">
          This needs Chrome or Edge in a normal (non-private) window — the
          ledger is stored in this browser&rsquo;s private file system (OPFS),
          which private mode and some browsers don&rsquo;t provide.
        </p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </main>
    )
  }

  const appBody =
    state.status === 'onboarding' ? (
      <main id="main" className="scroll-panel h-dvh">
        <Suspense fallback={<OnboardingPaintShell />}>
          <OnboardingScreen
            storageReady={storageReady}
            onComplete={() => {
              queryClient.setQueryData(queryKeys.onboarding, false)
              void (async () => {
                try {
                  const { getOverview } = await import('#/data/repo/overview')
                  const { currentYearMonth } = await import('#/lib/finance')
                  const yearMonth = currentYearMonth()
                  const overview = await getOverview(yearMonth)
                  queryClient.setQueryData(
                    queryKeys.overviewMonth(yearMonth),
                    overview,
                  )
                  queryClient.setQueryData(
                    queryKeys.settings,
                    overview.settings,
                  )
                } catch {
                  // overview warm is best-effort
                }
              })()
              setState({ status: 'ready' })
            }}
          />
        </Suspense>
      </main>
    ) : state.status === 'ready' ? (
      children
    ) : null

  // First-run mounts the wizard immediately (no showContent wait). Returning users
  // keep the sheet until handoff so the app paints underneath before the lift.
  const showAppBody =
    state.status === 'onboarding' ||
    firstLoad.showContent ||
    firstLoad.done
  const showGate = gateArmed && !firstLoad.done

  // Stable tree once content mounts: never unwrap/remount (avoids page-enter flicker).
  // Gate is a physical sheet that lifts up over the already-painted app.
  return (
    <>
      {showAppBody ? appBody : null}
      {showGate ? (
        <FirstLoadScreen
          key={firstLoad.session}
          phase={firstLoad.phase}
          cycleMs={firstLoad.cycleMs}
          caption={gateCaption(state.status)}
          overlay={firstLoad.showContent}
          onEnterComplete={firstLoad.onEnterComplete}
          onCycle={firstLoad.onCycle}
          onSettleComplete={firstLoad.onSettleComplete}
          onExitComplete={firstLoad.onExitComplete}
        />
      ) : null}
    </>
  )
}
