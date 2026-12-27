/** Low-level HTTP transport: the only module allowed to call `fetch`. */

import { API_URL } from '../config'
import { createNetworkError } from './errors'

export type HttpMethod = 'GET' | 'POST'

export interface HttpRequest {
  method: HttpMethod
  /** Path relative to the api-gateway, e.g. `/api/v1/consultas`. */
  path: string
  body?: unknown
  headers?: Readonly<Record<string, string>>
  /** Lets the caller cancel the request (unmount, new search). */
  signal?: AbortSignal
}

export interface HttpResponse {
  status: number
  /** Parsed JSON, or `undefined` when the body is empty or not JSON. */
  body: unknown
  headers: Headers
  /** Filled by the trace decorator; `null` on the raw transport. */
  traceId: string | null
}

/** Sends a request; rejects only for network failures and aborts. */
export type HttpTransport = (request: HttpRequest) => Promise<HttpResponse>

/** Upper bound for one call; above the longest gateway timeout (18 s). */
const REQUEST_TIMEOUT_MS = 20_000

const JSON_CONTENT_TYPE = 'application/json'

function buildHeaders(request: HttpRequest): Headers {
  const headers = new Headers({ Accept: JSON_CONTENT_TYPE })
  if (request.body !== undefined) {
    headers.set('Content-Type', JSON_CONTENT_TYPE)
  }
  Object.entries(request.headers ?? {}).forEach(([name, value]) => {
    headers.set(name, value)
  })
  return headers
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

/** Merges the caller signal with the request timeout. */
function buildSignal(callerSignal: AbortSignal | undefined): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  return callerSignal
    ? AbortSignal.any([callerSignal, timeoutSignal])
    : timeoutSignal
}

/**
 * Transport backed by `fetch`. A caller abort is rethrown as is so hooks can
 * ignore it; any other failure becomes a NETWORK `ApiError`.
 */
export const fetchTransport: HttpTransport = async (request) => {
  const init: RequestInit = {
    method: request.method,
    headers: buildHeaders(request),
    body: request.body === undefined ? undefined : JSON.stringify(request.body),
    signal: buildSignal(request.signal),
  }

  let response: Response
  try {
    response = await fetch(`${API_URL}${request.path}`, init)
  } catch (error) {
    if (request.signal?.aborted) {
      throw error
    }
    throw createNetworkError()
  }

  const body = await readBodySafely(response, request.signal)
  return { status: response.status, body, headers: response.headers, traceId: null }
}

/** Body read can also fail mid-stream (network drop); treat as no body. */
async function readBodySafely(
  response: Response,
  callerSignal: AbortSignal | undefined,
): Promise<unknown> {
  try {
    return await readJsonBody(response)
  } catch (error) {
    if (callerSignal?.aborted) {
      throw error
    }
    throw createNetworkError()
  }
}
