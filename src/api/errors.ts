/** Normalized API error shared by every screen (plan section 9.2). */

export const API_ERROR_KIND = {
  /** No response: offline, DNS, CORS, connection refused or timeout. */
  NETWORK: 'NETWORK',
  /** HTTP 400: the request is invalid. */
  VALIDATION: 'VALIDATION',
  /** HTTP 404: protocol or order not found. */
  NOT_FOUND: 'NOT_FOUND',
  /** HTTP 409: duplicated debt, expired query or state not allowed. */
  CONFLICT: 'CONFLICT',
  /** HTTP 422: the payload was rejected. */
  UNPROCESSABLE: 'UNPROCESSABLE',
  /** HTTP 429: rate limit exceeded (`Retry-After` may be present). */
  RATE_LIMITED: 'RATE_LIMITED',
  /** HTTP 502 or 504: providers failed or took too long. */
  UPSTREAM: 'UPSTREAM',
  /** Any other unexpected status. */
  UNKNOWN: 'UNKNOWN',
} as const

export type ApiErrorKind = (typeof API_ERROR_KIND)[keyof typeof API_ERROR_KIND]

const KIND_BY_STATUS: Readonly<Record<number, ApiErrorKind>> = {
  400: API_ERROR_KIND.VALIDATION,
  404: API_ERROR_KIND.NOT_FOUND,
  409: API_ERROR_KIND.CONFLICT,
  422: API_ERROR_KIND.UNPROCESSABLE,
  429: API_ERROR_KIND.RATE_LIMITED,
  502: API_ERROR_KIND.UPSTREAM,
  504: API_ERROR_KIND.UPSTREAM,
}

/** Default user-facing messages (PT-BR), used when the API sends none. */
const DEFAULT_MESSAGES: Readonly<Record<ApiErrorKind, string>> = {
  NETWORK: 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.',
  VALIDATION: 'Os dados informados são inválidos.',
  NOT_FOUND: 'Não encontramos o que você procurou.',
  CONFLICT: 'Esta operação não pode ser feita agora.',
  UNPROCESSABLE: 'Não foi possível processar os dados informados.',
  RATE_LIMITED: 'Muitas tentativas em pouco tempo. Aguarde um instante e tente de novo.',
  UPSTREAM: 'Os serviços de consulta estão indisponíveis no momento. Tente novamente em instantes.',
  UNKNOWN: 'Ocorreu um erro inesperado. Tente novamente.',
}

/** Fields of the standard error body, all optional because it is untrusted. */
export interface ErrorPayload {
  codigo: string | null
  mensagem: string | null
  traceId: string | null
  protocolo: string | null
}

export interface ApiErrorInit {
  kind: ApiErrorKind
  status: number | null
  message?: string | null
  codigo?: string | null
  traceId?: string | null
  protocolo?: string | null
  retryAfterSeconds?: number | null
}

/** Error raised by the apiClient for every failed call. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind
  /** HTTP status, or null when there was no response. */
  readonly status: number | null
  /** Machine-readable code from the standard error body. */
  readonly codigo: string | null
  /** Correlation id to find the request in the service logs. */
  readonly traceId: string | null
  readonly protocolo: string | null
  /** Seconds to wait before retrying (HTTP 429). */
  readonly retryAfterSeconds: number | null

  constructor(init: ApiErrorInit) {
    super(init.message?.trim() || DEFAULT_MESSAGES[init.kind])
    this.name = 'ApiError'
    this.kind = init.kind
    this.status = init.status
    this.codigo = init.codigo ?? null
    this.traceId = init.traceId ?? null
    this.protocolo = init.protocolo ?? null
    this.retryAfterSeconds = init.retryAfterSeconds ?? null
  }
}

/** Machine-readable `erro.codigo` values the screens react to. */
export const API_ERROR_CODE = {
  /** The search of a query ended in `ERRO`: following it again never helps. */
  SEARCH_FAILED: 'PROVEDORES_INDISPONIVEIS',
} as const

/** Type guard usable in `catch` blocks and error components. */
export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

/** Whether the error says the query itself failed, so a new one is needed. */
export function isSearchFailedError(error: unknown): boolean {
  return isApiError(error) && error.codigo === API_ERROR_CODE.SEARCH_FAILED
}

/** Builds the error of a request that never got an HTTP response. */
export function createNetworkError(): ApiError {
  return new ApiError({ kind: API_ERROR_KIND.NETWORK, status: null })
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  const isRecord = typeof value === 'object' && value !== null
  return isRecord && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

/** Reads the standard error body defensively; any field may be missing. */
export function parseErrorPayload(body: unknown): ErrorPayload {
  const root = asRecord(body)
  const erro = asRecord(root?.erro)

  return {
    codigo: asNonEmptyString(erro?.codigo),
    mensagem: asNonEmptyString(erro?.mensagem),
    traceId: asNonEmptyString(root?.trace_id),
    protocolo: asNonEmptyString(root?.protocolo),
  }
}

/** Parses `Retry-After` given in seconds; HTTP dates are ignored. */
export function parseRetryAfter(value: string | null): number | null {
  const seconds = Number(value)
  const isValid = value !== null && value.trim() !== '' && seconds >= 0
  return isValid && Number.isFinite(seconds) ? seconds : null
}

/** Maps an HTTP status to the error kind. */
export function kindFromStatus(status: number): ApiErrorKind {
  return KIND_BY_STATUS[status] ?? API_ERROR_KIND.UNKNOWN
}
