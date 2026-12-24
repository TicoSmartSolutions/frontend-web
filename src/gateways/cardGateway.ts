/**
 * Contracts of the card gateway SDKs (Adapter port).
 *
 * The card number only travels from the browser to the gateway SDK URL
 * (RN-22): it is never sent to our services, logged or persisted.
 */

/** Card data typed by the customer. Lives only in memory. */
export interface CardData {
  /** Digits only, no spaces. */
  number: string
  holderName: string
  /** 1 to 12. */
  expiryMonth: number
  /** Four digits, e.g. 2030. */
  expiryYear: number
  cvv: string
}

/** One adapter per gateway SDK (`card-a`, `card-b`). */
export interface CardGatewayAdapter {
  /** Gateway id, as returned by the `gateway-cartao` endpoint. */
  readonly id: string
  /** Exchanges the card for a one-time token. Resolves with the token only. */
  tokenize(card: CardData, signal?: AbortSignal): Promise<string>
}

export const TOKENIZATION_ERROR_KIND = {
  /** The gateway rejected the card data (HTTP 422). */
  INVALID_CARD: 'INVALID_CARD',
  /** No response from the gateway (offline, CORS, timeout). */
  NETWORK: 'NETWORK',
  /** The gateway answered with an unexpected status or body. */
  UNAVAILABLE: 'UNAVAILABLE',
  /** The gateway id is not registered in this frontend. */
  UNSUPPORTED_GATEWAY: 'UNSUPPORTED_GATEWAY',
} as const

export type TokenizationErrorKind =
  (typeof TOKENIZATION_ERROR_KIND)[keyof typeof TOKENIZATION_ERROR_KIND]

export interface TokenizationErrorInit {
  kind: TokenizationErrorKind
  /** Safe, user-facing message (PT-BR). Never contains card data. */
  message: string
  /** Machine-readable code sent by the gateway, if any. */
  codigo?: string | null
}

/** Failure to obtain a card token; the message is safe to show. */
export class TokenizationError extends Error {
  readonly kind: TokenizationErrorKind
  readonly codigo: string | null

  constructor(init: TokenizationErrorInit) {
    super(init.message)
    this.name = 'TokenizationError'
    this.kind = init.kind
    this.codigo = init.codigo ?? null
  }
}

/** Type guard usable in `catch` blocks. */
export function isTokenizationError(error: unknown): error is TokenizationError {
  return error instanceof TokenizationError
}
