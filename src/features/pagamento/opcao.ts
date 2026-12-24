/** Parsing of the `?opcao=` query string into a known payment option. */

import type { OpcaoPagamento } from '../../api'
import { OPCAO_LABEL } from './labels'

const KNOWN_OPCOES = new Set<string>(Object.keys(OPCAO_LABEL))

/** Returns the option for a raw query value, or null when unknown. */
export function parseOpcao(raw: string | null): OpcaoPagamento | null {
  return raw !== null && KNOWN_OPCOES.has(raw) ? (raw as OpcaoPagamento) : null
}
