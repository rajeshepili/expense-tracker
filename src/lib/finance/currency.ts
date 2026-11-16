export const CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'INR',
  'CAD',
  'AUD',
  'JPY',
  'CHF',
  'SEK',
  'NOK',
  'DKK',
  'PLN',
  'CZK',
  'HUF',
  'RON',
  'TRY',
  'BRL',
  'MXN',
  'ARS',
  'CLP',
  'COP',
  'PEN',
  'ZAR',
  'NGN',
  'EGP',
  'KES',
  'AED',
  'SAR',
  'ILS',
  'SGD',
  'HKD',
  'TWD',
  'KRW',
  'CNY',
  'THB',
  'MYR',
  'IDR',
  'PHP',
  'VND',
  'NZD',
] as const

export type CurrencyCode = (typeof CURRENCIES)[number]

export function isCurrencyCode(value: string): value is CurrencyCode {
  return (CURRENCIES as readonly string[]).includes(value)
}

export function currencyLabel(code: string) {
  try {
    const parts = new Intl.NumberFormat('en', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'symbol',
    }).formatToParts(0)
    const symbol = parts.find((part) => part.type === 'currency')?.value ?? code
    return symbol === code ? code : `${code} (${symbol})`
  } catch {
    return code
  }
}

const moneyFormatterCache = new Map<string, Intl.NumberFormat>()

function moneyFormatter(currency: string): Intl.NumberFormat {
  let fmt = moneyFormatterCache.get(currency)
  if (!fmt) {
    fmt = new Intl.NumberFormat('en', { style: 'currency', currency })
    moneyFormatterCache.set(currency, fmt)
  }
  return fmt
}

export const money = (amount: number, currency = 'USD') =>
  moneyFormatter(currency).format(amount)

const percentFormatter = new Intl.NumberFormat('en', {
  style: 'percent',
  maximumFractionDigits: 0,
})

export const percent = (value: number) => percentFormatter.format(value)

export function currencyFractionDigits(code: string): number {
  try {
    const digits = moneyFormatter(code).resolvedOptions().maximumFractionDigits
    return typeof digits === 'number' ? digits : 2
  } catch {
    return 2
  }
}

export type AmountStepKind =
  | 'budget'
  | 'balance'
  | 'transaction'
  | 'contribution'

export function amountInputStep(
  currency: string,
  kind: AmountStepKind,
): number {
  const digits = currencyFractionDigits(currency)
  const zeroDecimal = digits === 0
  switch (kind) {
    case 'budget':
      return zeroDecimal ? 100 : 50
    case 'balance':
    case 'contribution':
      return zeroDecimal ? 100 : 10
    case 'transaction':
    default:
      return zeroDecimal ? 1 : 10 ** -digits
  }
}

export function amountInputMode(
  currency: string,
): 'numeric' | 'decimal' {
  return currencyFractionDigits(currency) === 0 ? 'numeric' : 'decimal'
}
