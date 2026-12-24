import { PEDIDO_STATUS } from '../../api'
import type { PedidoItem, PedidoStatus } from '../../api'
import { formatCurrency, formatDate } from './format'
import { ITEM_STATUS_LABEL, TIPO_DEBITO_LABEL } from './labels'

/** Without a confirmed payment, the items of these orders are not in any queue. */
const UNPAID_ORDER_STATUS: readonly PedidoStatus[] = [
  PEDIDO_STATUS.RECUSADO,
  PEDIDO_STATUS.EXPIRADO,
]

export interface PedidoItensProps {
  itens: readonly PedidoItem[]
  pedidoStatus: PedidoStatus
}

/** Status of each debt of the order, updated by the polling of the page. */
export function PedidoItens({ itens, pedidoStatus }: PedidoItensProps) {
  const unpaid = UNPAID_ORDER_STATUS.includes(pedidoStatus)

  return (
    <section aria-labelledby="pedido-itens-title">
      <h2 id="pedido-itens-title">Débitos do pedido</h2>
      <ul className="pedido-itens" data-testid="pedido-itens">
        {itens.map((item, index) => (
          <li
            className="pedido-itens__item"
            key={`${item.tipo}-${item.vencimento}-${index}`}
            data-testid="pedido-item"
          >
            <p className="pedido-itens__title">
              <strong>{TIPO_DEBITO_LABEL[item.tipo]}</strong> · vencimento{' '}
              {formatDate(item.vencimento)}
            </p>
            <p>
              Valor: {formatCurrency(item.valor)} · Situação:{' '}
              <span data-testid="pedido-item-status">
                {unpaid
                  ? 'Não quitado'
                  : (ITEM_STATUS_LABEL[item.status] ?? item.status)}
              </span>
            </p>
            {item.motivo && (
              <p className="pagamento__hint" data-testid="pedido-item-motivo">
                Motivo: {item.motivo}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
