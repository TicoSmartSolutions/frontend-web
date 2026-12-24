import { API_ERROR_KIND, isApiError } from '../api'

const GENERIC_MESSAGE = 'Ocorreu um erro inesperado. Tente novamente.'

export interface ErrorMessageProps {
  /** Any thrown value; `ApiError` details (trace_id, 429) are shown. */
  error: unknown
  /** When given, shows a "Tentar novamente" button. */
  onRetry?: () => void
  /** True while the retry is running: the button is disabled. */
  isRetrying?: boolean
  title?: string
}

/** Describes how long to wait after a rate limit response, if known. */
function retryHint(seconds: number | null): string | null {
  if (seconds === null) {
    return null
  }
  const unit = seconds === 1 ? 'segundo' : 'segundos'
  return `Tente novamente em ${seconds} ${unit}.`
}

/** Shared error box: simple message plus the `trace_id` for support. */
export function ErrorMessage({
  error,
  onRetry,
  isRetrying = false,
  title = 'Algo deu errado',
}: ErrorMessageProps) {
  const apiError = isApiError(error) ? error : null
  const message = apiError?.message ?? GENERIC_MESSAGE
  const traceId = apiError?.traceId ?? null
  const hint =
    apiError?.kind === API_ERROR_KIND.RATE_LIMITED
      ? retryHint(apiError.retryAfterSeconds)
      : null

  return (
    <section className="error-message" role="alert" data-testid="error-message">
      <h2 className="error-message__title">{title}</h2>
      <p data-testid="error-message-text">{message}</p>
      {hint && <p>{hint}</p>}
      {traceId && (
        <p className="error-message__trace">
          Código de rastreio: <code data-testid="error-trace-id">{traceId}</code>
        </p>
      )}
      {onRetry && (
        <button
          type="button"
          className="button"
          onClick={onRetry}
          disabled={isRetrying}
          aria-busy={isRetrying}
          data-testid="error-retry"
        >
          Tentar novamente
        </button>
      )}
    </section>
  )
}
