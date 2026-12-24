/** Runtime configuration read from Vite build-time variables. */

const DEFAULT_API_URL = 'http://localhost:8000'
const DEFAULT_GATEWAY_SDK_URL = 'http://localhost:8091'

/** Interval between status checks while a query or order is not final. */
export const POLLING_INTERVAL_MS = 2000

/** Removes trailing slashes and falls back to the default when empty. */
function resolveUrl(value: string | undefined, fallback: string): string {
  const trimmed = (value ?? '').trim().replace(/\/+$/, '')
  return trimmed === '' ? fallback : trimmed
}

/** Base URL of the api-gateway. */
export const API_URL: string = resolveUrl(
  import.meta.env.VITE_API_URL,
  DEFAULT_API_URL,
)

/** Base URL of the simulated card gateway SDK (tokenization only). */
export const GATEWAY_SDK_URL: string = resolveUrl(
  import.meta.env.VITE_GATEWAY_SDK_URL,
  DEFAULT_GATEWAY_SDK_URL,
)
