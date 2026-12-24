/**
 * Adapter of the simulated card gateway SDK (plan section 9.2):
 *
 * `POST {sdkUrl}/card-gateway/{id}/tokens` with the card JSON
 * → 201 `{token}`; invalid card → 422 `{erro: {codigo, mensagem}}`.
 */

import { TOKENIZATION_ERROR_KIND, TokenizationError } from './cardGateway'
import type { CardData, CardGatewayAdapter } from './cardGateway'
import type { GatewayResponse, GatewayTransport } from './gatewayTransport'

const HTTP_CREATED = 201
const HTTP_UNPROCESSABLE = 422
/** Gateway messages are shown to the customer, so they are bounded. */
const MAX_GATEWAY_MESSAGE_LENGTH = 200

const INVALID_CARD_MESSAGE =
  'Os dados do cartão foram recusados. Confira os dados e tente novamente.'
const UNAVAILABLE_MESSAGE =
  'O serviço do cartão está indisponível no momento. Tente novamente em instantes.'

interface GatewayErrorPayload {
  codigo: string | null
  mensagem: string | null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  const isRecord = typeof value === 'object' && value !== null
  return isRecord && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

/** Reads `{erro: {codigo, mensagem}}` defensively. */
function parseGatewayError(body: unknown): GatewayErrorPayload {
  const erro = asRecord(asRecord(body)?.erro)
  const mensagem = asNonEmptyString(erro?.mensagem)

  return {
    codigo: asNonEmptyString(erro?.codigo),
    mensagem: mensagem?.slice(0, MAX_GATEWAY_MESSAGE_LENGTH) ?? null,
  }
}

function invalidCardError(body: unknown): TokenizationError {
  const payload = parseGatewayError(body)
  return new TokenizationError({
    kind: TOKENIZATION_ERROR_KIND.INVALID_CARD,
    message: payload.mensagem ?? INVALID_CARD_MESSAGE,
    codigo: payload.codigo,
  })
}

function unavailableError(): TokenizationError {
  return new TokenizationError({
    kind: TOKENIZATION_ERROR_KIND.UNAVAILABLE,
    message: UNAVAILABLE_MESSAGE,
  })
}

/** Extracts the token of a 201 response; anything else is unavailable. */
function readToken(response: GatewayResponse): string {
  if (response.status === HTTP_UNPROCESSABLE) {
    throw invalidCardError(response.body)
  }
  const token = asNonEmptyString(asRecord(response.body)?.token)
  if (response.status !== HTTP_CREATED || token === null) {
    throw unavailableError()
  }
  return token
}

/** Request body of the SDK contract (snake_case, integer expiry). */
function toTokenRequestBody(card: CardData): Record<string, unknown> {
  return {
    number: card.number,
    holder_name: card.holderName,
    expiry_month: card.expiryMonth,
    expiry_year: card.expiryYear,
    cvv: card.cvv,
  }
}

/**
 * Creates the adapter of one gateway SDK. All simulated gateways share the
 * same contract, so the id (`card-a`, `card-b`) only changes the URL.
 */
export function createHttpCardGatewayAdapter(
  id: string,
  sdkUrl: string,
  transport: GatewayTransport,
): CardGatewayAdapter {
  const tokensUrl = `${sdkUrl}/card-gateway/${encodeURIComponent(id)}/tokens`

  return {
    id,
    async tokenize(card, signal) {
      const response = await transport({
        url: tokensUrl,
        body: toTokenRequestBody(card),
        signal,
      })
      return readToken(response)
    },
  }
}
