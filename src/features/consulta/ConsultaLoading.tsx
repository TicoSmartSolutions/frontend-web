import './consulta.css'

export interface ConsultaLoadingProps {
  message?: string
}

/** Loading state announced to screen readers (polite live region). */
export function ConsultaLoading({
  message = 'Consultando os débitos do veículo. Isso pode levar alguns segundos...',
}: ConsultaLoadingProps) {
  return (
    <div
      className="consulta-loading"
      role="status"
      aria-live="polite"
      data-testid="consulta-loading"
    >
      <span className="consulta-loading__spinner" aria-hidden="true" />
      <p>{message}</p>
    </div>
  )
}
