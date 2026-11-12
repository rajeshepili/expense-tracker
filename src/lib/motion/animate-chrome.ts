import type { AnimationPlaybackControls, DOMKeyframesDefinition } from 'motion'
import { prefersReducedMotion } from './reduced'
import { chromeReduced, chromeSpring } from './spring'

const runs = new WeakMap<Element, AnimationPlaybackControls>()

export type ChromeKeyframes = DOMKeyframesDefinition

type AnimateFn = typeof import('motion').animate

let animateFn: AnimateFn | null = null
let animateLoading: Promise<AnimateFn> | null = null

function loadAnimate() {
  if (animateFn) return Promise.resolve(animateFn)
  if (!animateLoading) {
    animateLoading = import('motion').then((m) => {
      animateFn = m.animate
      return m.animate
    })
  }
  return animateLoading
}

/** Retarget without stop() so the spring keeps velocity. Loads `motion` on first use. */
export function animateChrome(
  el: Element,
  keyframes: ChromeKeyframes,
  options?: Parameters<AnimateFn>[2],
): void {
  void loadAnimate().then((animate) => {
    if (prefersReducedMotion()) {
      runs.get(el)?.stop()
      const controls = animate(el, keyframes, { ...chromeReduced, ...options })
      runs.set(el, controls)
      return
    }
    const controls = animate(el, keyframes, { ...chromeSpring, ...options })
    runs.set(el, controls)
  })
}

export function snapChrome(
  el: HTMLElement,
  styles: Partial<CSSStyleDeclaration> & Record<string, string>,
) {
  runs.get(el)?.stop()
  runs.delete(el)
  Object.assign(el.style, styles)
}
