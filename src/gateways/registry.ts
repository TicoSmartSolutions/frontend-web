/** Registry of the card gateway adapters (open/closed: add one line). */

import { GATEWAY_SDK_URL } from '../config'
import { TOKENIZATION_ERROR_KIND, TokenizationError } from './cardGateway'
import type { CardGatewayAdapter } from './cardGateway'
import { fetchGatewayTransport } from './gatewayTransport'
import { createHttpCardGatewayAdapter } from './httpCardGatewayAdapter'

/** Gateways the frontend knows how to tokenize on (RN-19). */
export const SUPPORTED_CARD_GATEWAYS: readonly string[] = ['card-a', 'card-b']

const UNSUPPORTED_MESSAGE =
  'O meio de pagamento por cartão está indisponível no momento. Tente novamente em instantes.'

const adapters: ReadonlyMap<string, CardGatewayAdapter> = new Map(
  SUPPORTED_CARD_GATEWAYS.map((id) => [
    id,
    createHttpCardGatewayAdapter(id, GATEWAY_SDK_URL, fetchGatewayTransport),
  ]),
)

/** Returns the adapter of a gateway id sent by the payments-api. */
export function getCardGatewayAdapter(gatewayId: string): CardGatewayAdapter {
  const adapter = adapters.get(gatewayId)
  if (adapter === undefined) {
    throw new TokenizationError({
      kind: TOKENIZATION_ERROR_KIND.UNSUPPORTED_GATEWAY,
      message: UNSUPPORTED_MESSAGE,
    })
  }
  return adapter
}
