/** Links from the query result to the payment page. */

import type { OpcaoPagamento } from '../../api'
import { paths } from '../../routePaths'

/** Query string parameter that carries the chosen option to the payment page. */
export const OPCAO_QUERY_PARAM = 'opcao'

/** Payment page of a query, with the selected option in the query string. */
export function pagamentoLink(
  protocolo: string,
  opcao: OpcaoPagamento,
): string {
  const query = new URLSearchParams({ [OPCAO_QUERY_PARAM]: opcao })
  return `${paths.pagamento(protocolo)}?${query.toString()}`
}
