/**
 * Display helpers. They only format what the API returned: the UI never
 * computes monetary values.
 */

import type { OpcaoPagamento, TipoDebito } from '../../api'

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

/** Date as sent by the API (`AAAA-MM-DD`), parsed without time zones. */
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export const DEBITO_LABELS: Readonly<Record<TipoDebito, string>> = {
  IPVA: 'IPVA',
  MULTA: 'Multa',
}

export const OPCAO_LABELS: Readonly<Record<OpcaoPagamento, string>> = {
  TOTAL: 'Total (IPVA e multas)',
  SOMENTE_IPVA: 'Somente IPVA',
  SOMENTE_MULTAS: 'Somente multas',
}

/** Formats a number as Brazilian reais, e.g. `R$ 1.800,00`. */
export function formatBRL(value: number): string {
  return BRL_FORMATTER.format(value)
}

/** Formats `AAAA-MM-DD` as `DD/MM/AAAA`; unexpected input is returned as is. */
export function formatDate(isoDate: string): string {
  const match = ISO_DATE_PATTERN.exec(isoDate)
  if (match === null) {
    return isoDate
  }
  const [, year, month, day] = match
  return `${day}/${month}/${year}`
}

/** Label of a debt type, falling back to the raw value for new types. */
export function debitoLabel(tipo: TipoDebito): string {
  return DEBITO_LABELS[tipo] ?? tipo
}

/** Label of a payment option, falling back to the raw value. */
export function opcaoLabel(opcao: OpcaoPagamento): string {
  return OPCAO_LABELS[opcao] ?? opcao
}

/** Describes one card installment option, e.g. `6x de R$ 455,36`. */
export function formatParcela(quantidade: number, valorParcela: number): string {
  return `${quantidade}x de ${formatBRL(valorParcela)}`
}
