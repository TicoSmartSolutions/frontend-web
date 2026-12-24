/** Decorator that captures the `trace_id` of every response. */

import {
  ApiError,
  kindFromStatus,
  parseErrorPayload,
  parseRetryAfter,
} from './errors'
import type { HttpTransport } from './httpTransport'

export const TRACE_ID_HEADER = 'X-Trace-Id'
const RETRY_AFTER_HEADER = 'Retry-After'
const FIRST_ERROR_STATUS = 400

/**
 * Wraps a transport so that:
 * - every response carries the `trace_id` (header `X-Trace-Id`, falling back
 *   to the `trace_id` of the error body);
 * - every HTTP error status becomes an `ApiError` holding that `trace_id`,
 *   so the screens can show it and support can find the logs (RNF-5).
 */
export function withTraceId(transport: HttpTransport): HttpTransport {
  return async (request) => {
    const response = await transport(request)

    const payload = parseErrorPayload(response.body)
    const traceId = response.headers.get(TRACE_ID_HEADER) ?? payload.traceId
    const traced = { ...response, traceId }

    if (response.status < FIRST_ERROR_STATUS) {
      return traced
    }

    throw new ApiError({
      kind: kindFromStatus(response.status),
      status: response.status,
      message: payload.mensagem,
      codigo: payload.codigo,
      traceId,
      protocolo: payload.protocolo,
      retryAfterSeconds: parseRetryAfter(
        response.headers.get(RETRY_AFTER_HEADER),
      ),
    })
  }
}
