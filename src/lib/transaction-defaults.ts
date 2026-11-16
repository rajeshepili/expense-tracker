import { isCategoryType } from '#/lib/types'
import type { CategoryType } from '#/lib/types'

const STORAGE_KEY = 'expense-tracker-tx-defaults'

export type TransactionDefaults = {
  type: CategoryType
  categoryIdByType: Partial<Record<CategoryType, string>>
  paymentMethodId: string
}

const EMPTY_DEFAULTS: TransactionDefaults = {
  type: 'expense',
  categoryIdByType: {},
  paymentMethodId: '',
}

function isCategoryIdByType(
  v: unknown,
): v is Partial<Record<CategoryType, string>> {
  if (typeof v !== 'object' || v === null) return false
  return Object.entries(v).every(
    ([key, value]) => isCategoryType(key) && typeof value === 'string',
  )
}

function isPartialTransactionDefaults(
  v: unknown,
): v is Partial<TransactionDefaults> {
  if (typeof v !== 'object' || v === null) return false
  const record = v as Record<string, unknown>
  if (
    'type' in record &&
    record.type !== undefined &&
    (typeof record.type !== 'string' || !isCategoryType(record.type))
  ) {
    return false
  }
  if (
    'categoryIdByType' in record &&
    record.categoryIdByType !== undefined &&
    !isCategoryIdByType(record.categoryIdByType)
  ) {
    return false
  }
  if (
    'paymentMethodId' in record &&
    record.paymentMethodId !== undefined &&
    typeof record.paymentMethodId !== 'string'
  ) {
    return false
  }
  return true
}

export function readTransactionDefaults(): TransactionDefaults {
  if (typeof window === 'undefined') {
    return { ...EMPTY_DEFAULTS, categoryIdByType: {} }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return { ...EMPTY_DEFAULTS, categoryIdByType: {} }
    }
    const parsed: unknown = JSON.parse(raw)
    if (!isPartialTransactionDefaults(parsed)) {
      return { ...EMPTY_DEFAULTS, categoryIdByType: {} }
    }
    return {
      type: parsed.type === 'income' ? 'income' : 'expense',
      categoryIdByType: parsed.categoryIdByType ?? {},
      paymentMethodId: parsed.paymentMethodId ?? '',
    }
  } catch {
    return { ...EMPTY_DEFAULTS, categoryIdByType: {} }
  }
}

export function rememberTransactionDefaults(input: {
  type: CategoryType
  categoryId: string
  paymentMethodId: string
}) {
  if (typeof window === 'undefined') return
  const current = readTransactionDefaults()
  const next: TransactionDefaults = {
    type: input.type,
    categoryIdByType: {
      ...current.categoryIdByType,
      [input.type]: input.categoryId,
    },
    paymentMethodId: input.paymentMethodId,
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
}
