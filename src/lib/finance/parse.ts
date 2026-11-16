import { ValidationError } from '#/lib/errors'
import { isCurrencyCode, money } from './currency'

export function coerceFiniteNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

/**
 * Parse a money string as ≥ 0 (budget / starting balance).
 * Uses `Number(...)` + `Number.isFinite` — scientific notation like `1e2` is accepted.
 * Empty / whitespace / NaN / negative → ValidationError.
 */
export function parseNonNegativeAmount(
  raw: string,
  message = 'Enter a valid amount (0 or more)',
): number {
  const trimmed = String(raw).trim()
  // Number('') === 0 — reject empty before coercing.
  if (!trimmed) throw new ValidationError(message)
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < 0) {
    throw new ValidationError(message)
  }
  return value
}

/**
 * Parse a money string as > 0 (contributions / transfers / fund amounts).
 * Empty / whitespace / NaN / zero / negative → ValidationError.
 */
export function parsePositiveAmount(
  raw: string,
  message = 'Enter a valid amount greater than 0',
): number {
  const trimmed = String(raw).trim()
  if (!trimmed) throw new ValidationError(message)
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value <= 0) {
    throw new ValidationError(message)
  }
  return value
}

/**
 * Normalize and validate a display currency code.
 * Prefer the curated list, then confirm `Intl` accepts it via `money(0, code)`.
 */
export function parseDisplayCurrency(
  raw: string,
  message = 'Choose a valid currency',
): string {
  const code = String(raw).trim().toUpperCase()
  if (!isCurrencyCode(code)) {
    throw new ValidationError(message)
  }
  try {
    money(0, code)
  } catch {
    throw new ValidationError(message)
  }
  return code
}
