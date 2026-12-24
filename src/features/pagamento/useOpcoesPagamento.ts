import { apiClient } from '../../api'
import type { Pagamentos } from '../../api'
import { usePolling } from '../../hooks/usePolling'

export interface UseOpcoesPagamentoResult {
  /** Simulated options, or null while loading or after an error. */
  pagamentos: Pagamentos | null
  isLoading: boolean
  error: unknown
  reload: () => void
}

/** A single load is final: this is a one-shot use of `usePolling`. */
const isAlwaysFinal = (): boolean => true

/** Loads the payment options of a query once (and again on `reload`). */
export function useOpcoesPagamento(protocolo: string): UseOpcoesPagamentoResult {
  const { data, error, isPolling, restart } = usePolling<Pagamentos>({
    fetcher: (signal) => apiClient.obterOpcoesPagamento(protocolo, { signal }),
    isFinal: isAlwaysFinal,
    enabled: protocolo !== '',
    resetKey: protocolo,
  })

  return {
    pagamentos: data,
    isLoading: isPolling,
    error,
    reload: restart,
  }
}
