import './consulta.css'

const DEFAULT_MESSAGE =
  'Consultando os débitos do veículo. Isso pode levar alguns segundos...'

const LEAVE_PAGE_HINT =
  'Você pode sair desta página e consultar depois pela placa ou pelo protocolo.'

export interface ConsultaLoadingProps {
  /** Text to show; the generic loading text when absent. */
  message?: string
  /** When given, the protocol and the "you can leave" hint are shown too. */
  protocolo?: string
}

/** Loading state announced to screen readers (polite live region). */
export function ConsultaLoading({
  message = DEFAULT_MESSAGE,
  protocolo,
}: ConsultaLoadingProps) {
  return (
    <div
      className="consulta-loading"
      role="status"
      aria-live="polite"
      data-testid="consulta-loading"
    >
      <span className="consulta-loading__spinner" aria-hidden="true" />
      <div className="consulta-loading__text">
        <p data-testid="consulta-mensagem">{message}</p>
        {protocolo !== undefined && (
          <>
            <p>
              Protocolo:{' '}
              <code
                className="consulta-loading__protocolo"
                data-testid="consulta-protocolo-pendente"
              >
                {protocolo}
              </code>
            </p>
            <p>{LEAVE_PAGE_HINT}</p>
          </>
        )}
      </div>
    </div>
  )
}
