import { useState } from 'react'
import { PEDIDO_STATUS, apiClient, isPedidoFinal } from '../../api'
import type { Pedido } from '../../api'
import { POLLING_INTERVAL_MS } from '../../config'
import { usePolling } from '../../hooks/usePolling'
import type { UsePollingResult } from '../../hooks/usePolling'

/**
 * Slow interval for an expired PIX order: a PIX paid after the deadline moves
 * it from `EXPIRADO` to `EM_LIQUIDACAO` (decision 9), so it keeps being
 * checked, just less often.
 */
export const EXPIRED_PIX_POLLING_INTERVAL_MS = 15_000

/** Whether an expired order can still be paid (only PIX, after the deadline). */
function canRevive(pedido: Pedido): boolean {
  return (
    pedido.status === PEDIDO_STATUS.EXPIRADO && pedido.pagamento.forma === 'PIX'
  )
}

/** Polling stops on a final status, except an expired PIX order. */
export function isPollingFinal(pedido: Pedido): boolean {
  return isPedidoFinal(pedido) && !canRevive(pedido)
}

/** Follows the order (and the status of each item) until it is final. */
export function usePedido(pedidoId: string): UsePollingResult<Pedido> {
  const [isSlow, setIsSlow] = useState<boolean>(false)

  return usePolling<Pedido>({
    fetcher: async (signal) => {
      const pedido = await apiClient.obterPedido(pedidoId, { signal })
      setIsSlow(canRevive(pedido))
      return pedido
    },
    isFinal: isPollingFinal,
    intervalMs: isSlow ? EXPIRED_PIX_POLLING_INTERVAL_MS : POLLING_INTERVAL_MS,
    enabled: pedidoId !== '',
    resetKey: pedidoId,
  })
}
