import type { CSSProperties } from 'react'

export type FlipDelayStyle = CSSProperties & {
  '--flip-enter-delay'?: string
}

export function flipEnterDelayStyle(index: number): FlipDelayStyle {
  return {
    '--flip-enter-delay': `${Math.min(index, 8) * 40}ms`,
  }
}
