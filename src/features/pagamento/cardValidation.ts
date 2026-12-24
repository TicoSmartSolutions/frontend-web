/**
 * Validation of the card form. It only checks the format (the gateway is the
 * authority); the number never leaves this module except inside `CardData`.
 */

import type { CardData } from '../../gateways'

export const CARD_FIELDS = [
  'number',
  'holderName',
  'expiryMonth',
  'expiryYear',
  'cvv',
] as const

export type CardField = (typeof CARD_FIELDS)[number]

/** Raw text typed by the customer. */
export type CardFormValues = Record<CardField, string>

export type CardFieldErrors = Partial<Record<CardField, string>>

export const EMPTY_CARD_VALUES: CardFormValues = {
  number: '',
  holderName: '',
  expiryMonth: '',
  expiryYear: '',
  cvv: '',
}

const NUMBER_PATTERN = /^\d{12,19}$/
const MONTH_PATTERN = /^\d{1,2}$/
const YEAR_PATTERN = /^\d{4}$/
const CVV_PATTERN = /^\d{3,4}$/
const SEPARATORS_PATTERN = /[\s-]/g
const MAX_HOLDER_LENGTH = 64
const MIN_MONTH = 1
const MAX_MONTH = 12

export interface CardValidation {
  errors: CardFieldErrors
  /** Present only when there is no error. */
  card: CardData | null
}

function validateNumber(raw: string): string | null {
  return NUMBER_PATTERN.test(normalizeNumber(raw))
    ? null
    : 'Informe o número do cartão, de 12 a 19 dígitos.'
}

function normalizeNumber(raw: string): string {
  return raw.replace(SEPARATORS_PATTERN, '')
}

function validateHolder(raw: string): string | null {
  const holder = raw.trim()
  const isValid = holder !== '' && holder.length <= MAX_HOLDER_LENGTH
  return isValid ? null : 'Informe o nome como está no cartão.'
}

function validateMonth(raw: string): string | null {
  const month = Number(raw)
  const isValid =
    MONTH_PATTERN.test(raw) && month >= MIN_MONTH && month <= MAX_MONTH
  return isValid ? null : 'Informe o mês de validade, de 1 a 12.'
}

/** The card is valid through the end of its expiry month. */
function validateYear(
  rawYear: string,
  rawMonth: string,
  now: Date,
): string | null {
  if (!YEAR_PATTERN.test(rawYear)) {
    return 'Informe o ano de validade com 4 dígitos.'
  }
  const year = Number(rawYear)
  const month = Number(rawMonth)
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  const isExpired =
    year < currentYear ||
    (year === currentYear && MONTH_PATTERN.test(rawMonth) && month < currentMonth)
  return isExpired ? 'O cartão está vencido.' : null
}

function validateCvv(raw: string): string | null {
  return CVV_PATTERN.test(raw) ? null : 'Informe o código de segurança (3 ou 4 dígitos).'
}

/** Validates the form; `now` is injectable to keep it deterministic. */
export function validateCard(
  values: CardFormValues,
  now: Date = new Date(),
): CardValidation {
  const found: Record<CardField, string | null> = {
    number: validateNumber(values.number),
    holderName: validateHolder(values.holderName),
    expiryMonth: validateMonth(values.expiryMonth),
    expiryYear: validateYear(values.expiryYear, values.expiryMonth, now),
    cvv: validateCvv(values.cvv),
  }

  const errors: CardFieldErrors = {}
  CARD_FIELDS.forEach((field) => {
    const message = found[field]
    if (message !== null) {
      errors[field] = message
    }
  })
  if (Object.keys(errors).length > 0) {
    return { errors, card: null }
  }

  return {
    errors,
    card: {
      number: normalizeNumber(values.number),
      holderName: values.holderName.trim(),
      expiryMonth: Number(values.expiryMonth),
      expiryYear: Number(values.expiryYear),
      cvv: values.cvv,
    },
  }
}
