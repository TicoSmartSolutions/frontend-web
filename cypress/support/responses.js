/** Builders of the stubbed HTTP responses (the `response` of a stub). */

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE: 422,
  TOO_MANY_REQUESTS: 429,
  SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  GATEWAY_TIMEOUT: 504,
}

export const TRACE_ID = 'trace-e2e-0001'

/** Successful response with a JSON body. */
export function ok(body, statusCode = HTTP_STATUS.OK) {
  return { statusCode, body }
}

/** Response of the standard error format of the API. */
export function erroPadrao(statusCode, options = {}) {
  const {
    codigo = 'ERRO_E2E',
    mensagem = 'Mensagem de erro do teste.',
    traceId = TRACE_ID,
    protocolo,
    headers,
    delay,
  } = options
  const body = { erro: { codigo, mensagem }, trace_id: traceId }
  if (protocolo !== undefined) {
    body.protocolo = protocolo
  }
  return { statusCode, body, headers, delay }
}

/** Response that fails at the network level (no HTTP response at all). */
export const FALHA_DE_REDE = { forceNetworkError: true }
