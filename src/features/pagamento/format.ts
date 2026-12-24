/** Display helpers: money arrives ready and is only formatted here. */

const LOCALE = 'pt-BR'
const CURRENCY = 'BRL'
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const currencyFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
})

const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  dateStyle: 'short',
  timeStyle: 'short',
})

/** `1234.5` → `R$ 1.234,50`. */
export function formatCurrency(value: number): string {
  return currencyFormat.format(value)
}

/** `2024-05-10` → `10/05/2024`, with no time zone shift. */
export function formatDate(isoDate: string): string {
  const match = DATE_ONLY_PATTERN.exec(isoDate)
  if (match === null) {
    return isoDate
  }
  const [, year, month, day] = match
  return `${day}/${month}/${year}`
}

/** ISO 8601 date-time → local `10/05/2024 14:30`; invalid input is kept. */
export function formatDateTime(isoDateTime: string): string {
  const date = new Date(isoDateTime)
  return Number.isNaN(date.getTime()) ? isoDateTime : dateTimeFormat.format(date)
}
