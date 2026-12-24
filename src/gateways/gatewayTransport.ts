/**
 * Transport of the gateway SDK adapters: the only module besides
 * `src/api/httpTransport.ts` allowed to call `fetch`.
 *
 * It is separate from the api-gateway transport on purpose: it goes straight
 * to the SDK URL, with no trace decorator, no API base URL and no
 * credentials. Request bodies carry card data, so nothing here logs, stores
 * or echoes them.
 */

import { TOKENIZATION_ERROR_KIND, TokenizationError } from './cardGateway'

export interface GatewayRequest {
  /** Absolute URL of the SDK endpoint. */
  url: string
  /** JSON body; may contain card data. */
  body: unknown
  signal?: AbortSignal
}

export interface GatewayResponse {
  status: number
  /** Parsed JSON, or `undefined` when the body is empty or not JSON. */
  body: unknown
}

/** Sends a POST; rejects with `TokenizationError` (NETWORK) on failure. */
export type GatewayTransport = (
  request: GatewayRequest,
) => Promise<GatewayResponse>

/** Upper bound for one tokenization call. */
const GATEWAY_TIMEOUT_MS = 15_000

const JSON_CONTENT_TYPE = 'application/json'

const NETWORK_MESSAGE =
  'Não foi possível falar com o serviço do cartão. Verifique sua conexão e tente novamente.'

function buildSignal(callerSignal: AbortSignal | undefined): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(GATEWAY_TIMEOUT_MS)
  return callerSignal
    ? AbortSignal.any([callerSignal, timeoutSignal])
    : timeoutSignal
}

/** Reads the body as JSON without throwing on empty or invalid content. */
async function readJsonBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text === '') {
    return undefined
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

/** A caller abort is rethrown as is; any other failure is a NETWORK error. */
function toNetworkError(
  error: unknown,
  callerSignal: AbortSignal | undefined,
): unknown {
  if (callerSignal?.aborted) {
    return error
  }
  return new TokenizationError({
    kind: TOKENIZATION_ERROR_KIND.NETWORK,
    message: NETWORK_MESSAGE,
  })
}

/** Transport backed by `fetch`. */
export const fetchGatewayTransport: GatewayTransport = async (request) => {
  try {
    const response = await fetch(request.url, {
      method: 'POST',
      headers: {
        Accept: JSON_CONTENT_TYPE,
        'Content-Type': JSON_CONTENT_TYPE,
      },
      body: JSON.stringify(request.body),
      signal: buildSignal(request.signal),
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    })
    return { status: response.status, body: await readJsonBody(response) }
  } catch (error) {
    throw toNetworkError(error, request.signal)
  }
}
