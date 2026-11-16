const isoDateFormatters = new Map<boolean, Intl.DateTimeFormat>()

function isoDateFormatter(withYear: boolean): Intl.DateTimeFormat {
  let fmt = isoDateFormatters.get(withYear)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      ...(withYear ? { year: 'numeric' as const } : {}),
    })
    isoDateFormatters.set(withYear, fmt)
  }
  return fmt
}

export function formatIsoDate(iso: string, withYear = false) {
  if (!iso) return '—'
  const date = new Date(`${iso}T12:00:00`)
  if (isNaN(date.getTime())) return '—'
  return isoDateFormatter(withYear).format(date)
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function currentYearMonth(date = new Date()) {
  return date.toISOString().slice(0, 7)
}

export function isYearMonth(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number) {
  if (!isYearMonth(yearMonth)) return yearMonth
  const [year, month] = yearMonth.split('-').map(Number)
  if (year === undefined || month === undefined) return yearMonth
  const date = new Date(Date.UTC(year, month - 1 + deltaMonths, 1))
  return currentYearMonth(date)
}

/** Inclusive start / exclusive end ISO dates for a `YYYY-MM` month. */
export function yearMonthRange(yearMonth: string): {
  from: string
  to: string
} {
  const next = shiftYearMonth(yearMonth, 1)
  return { from: `${yearMonth}-01`, to: `${next}-01` }
}

export function yearRange(year: string): { from: string; to: string } {
  return { from: `${year}-01-01`, to: `${Number(year) + 1}-01-01` }
}

const yearMonthFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  year: 'numeric',
})

export function formatYearMonth(yearMonth: string) {
  const [year, month] = yearMonth.split('-').map(Number)
  if (!year || !month) return yearMonth
  return yearMonthFormatter.format(new Date(Date.UTC(year, month - 1, 1)))
}

export function compareIsoDate(a: string, b: string) {
  if (a === b) return 0
  return a < b ? -1 : 1
}

export function defaultDateForMonth(
  yearMonth: string | undefined,
  today = todayIso(),
) {
  if (!yearMonth || yearMonth === 'all' || !isYearMonth(yearMonth)) {
    return today
  }
  if (yearMonth === currentYearMonth(new Date(`${today}T12:00:00`))) {
    return today
  }
  const [year, month] = yearMonth.split('-').map(Number)
  if (year === undefined || month === undefined) return today
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${yearMonth}-${String(lastDay).padStart(2, '0')}`
}
