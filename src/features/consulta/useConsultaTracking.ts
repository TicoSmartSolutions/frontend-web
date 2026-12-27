import { apiClient, isConsultaFinal } from '../../api'
import type { Consulta } from '../../api'
import { usePolling } from '../../hooks/usePolling'

export interface UseConsultaTrackingResult {
  /** The finished query, or null while it is pending or failed. */
  consulta: Consulta | null
  /** Message of the API for the pending query (`GET` 202), or null. */
  mensagem: string | null
  /** Error that stopped the polling, or null. */
  error: unknown
  /** True while waiting for the first response or for a pending query. */
  isLoading: boolean
  /** Asks again (after an error or when `pagamentos` came as null). */
  retry: () => void
}

/**
 * Follows a query by protocol: polls `GET /consultas/{protocolo}` until it is
 * concluded (HTTP 200) or fails, then stops (Observer over the polling hook).
 */
export function useConsultaTracking(
  protocolo: string | undefined,
): UseConsultaTrackingResult {
  const { data, error, isPolling, restart } = usePolling({
    fetcher: (signal) => apiClient.obterConsulta(protocolo ?? '', { signal }),
    isFinal: isConsultaFinal,
    enabled: protocolo !== undefined && protocolo !== '',
    resetKey: protocolo ?? '',
  })

  const consulta = data?.situacao === 'concluida' ? data.consulta : null

  const mensagem =
    data?.situacao === 'pendente' ? data.consulta.mensagem || null : null

  return {
    consulta,
    mensagem,
    error,
    isLoading: error === null && isPolling,
    retry: restart,
  }
}
