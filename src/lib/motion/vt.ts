import { prefersReducedMotion } from './reduced'
import type { MonthDirection } from './directions'
import { asViewTransitionDocument } from './view-transition-document'

export type VtKind = 'page' | 'month' | 'theme'

type StartVtArgs = {
  update: () => void
  kind: VtKind
  direction?: MonthDirection
}

export function applyRouteVtDirection(back: boolean): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.vtRoute = back ? 'back' : 'forward'
}

export function clearRouteVtDirection(): void {
  if (typeof document === 'undefined') return
  delete document.documentElement.dataset.vtRoute
}

export function applyMonthVtDirection(direction: MonthDirection): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.vtMonth =
    direction === 'month-back' ? 'back' : 'forward'
}

export function clearMonthVtDirection(): void {
  if (typeof document === 'undefined') return
  delete document.documentElement.dataset.vtMonth
}

export function startVT(args: StartVtArgs): ViewTransition | undefined {
  const { update, direction } = args
  if (typeof document === 'undefined') {
    update()
    return undefined
  }
  if (prefersReducedMotion()) {
    update()
    return undefined
  }
  const doc = asViewTransitionDocument()
  if (typeof doc.startViewTransition !== 'function') {
    update()
    return undefined
  }

  if (direction) applyMonthVtDirection(direction)

  return doc.startViewTransition(update)
}

export function activeViewTransition(): ViewTransition | null {
  if (typeof document === 'undefined') return null
  return asViewTransitionDocument().activeViewTransition ?? null
}
