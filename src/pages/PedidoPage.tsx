import { Link, useParams } from 'react-router-dom'
import { PEDIDO_STATUS } from '../api'
import type { Pedido } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { formatCurrency } from '../features/pagamento/format'
import {
  FORMA_LABEL,
  OPCAO_LABEL,
  PEDIDO_STATUS_HINT,
  PEDIDO_STATUS_LABEL,
} from '../features/pagamento/labels'
import { PagarNovamente } from '../features/pagamento/PagarNovamente'
import { PedidoItens } from '../features/pagamento/PedidoItens'
import {
  canPayAgain,
  hasPixCode,
  isConfirmingPayment,
} from '../features/pagamento/pedidoState'
import { PixPayment } from '../features/pagamento/PixPayment'
import { usePedido } from '../features/pagamento/usePedido'
import { paths } from '../routePaths'
import type { RouteParams } from '../routePaths'
import '../features/pagamento/pagamento.css'

/** Statuses in which the PIX code is still worth showing. */
const PIX_VISIBLE_STATUS: readonly string[] = [
  PEDIDO_STATUS.AGUARDANDO_PAGAMENTO,
  PEDIDO_STATUS.EXPIRADO,
]

function paymentSummary(pedido: Pedido): string {
  const { forma, parcelas, valor_parcela: valorParcela } = pedido.pagamento
  const base = FORMA_LABEL[forma] ?? forma
  if (parcelas === undefined || valorParcela === undefined) {
    return base
  }
  return `${base}, ${parcelas}x de ${formatCurrency(valorParcela)}`
}

/** Order data, status, PIX code (when due), new payment and status of each item. */
function PedidoDetalhes({
  pedido,
  onPaid,
}: {
  pedido: Pedido
  onPaid: () => void
}) {
  const { pix_copia_e_cola: pixCode, expira_em: expiraEm } = pedido.pagamento
  const showPix = hasPixCode(pedido) && PIX_VISIBLE_STATUS.includes(pedido.status)
  const confirming = isConfirmingPayment(pedido)

  return (
    <>
      <div className="pedido-status" role="status" data-testid="pedido-status-box">
        <p>
          Situação:{' '}
          <strong data-testid="pedido-status">
            {PEDIDO_STATUS_LABEL[pedido.status] ?? pedido.status}
          </strong>
        </p>
        <p data-testid="pedido-status-hint">
          {PEDIDO_STATUS_HINT[pedido.status] ?? ''}
        </p>
        {confirming && (
          <p data-testid="pedido-confirmando">
            Estamos confirmando o seu pagamento. Não é preciso pagar de novo:
            esta tela se atualiza sozinha.
          </p>
        )}
        {!confirming && pedido.motivo && (
          <p data-testid="pedido-motivo">Motivo: {pedido.motivo}</p>
        )}
      </div>

      <dl className="pedido-resumo" data-testid="pedido-resumo">
        <dt>Placa</dt>
        <dd data-testid="pedido-placa">{pedido.placa}</dd>
        <dt>O que foi pago</dt>
        <dd>{OPCAO_LABEL[pedido.opcao] ?? pedido.opcao}</dd>
        <dt>Forma de pagamento</dt>
        <dd>{paymentSummary(pedido)}</dd>
        <dt>Valor total</dt>
        <dd data-testid="pedido-valor-total">
          {formatCurrency(pedido.valor_total)}
        </dd>
      </dl>

      {showPix && (
        <PixPayment
          code={pixCode ?? ''}
          expiresAt={expiraEm}
          expired={pedido.status === PEDIDO_STATUS.EXPIRADO}
        />
      )}

      {canPayAgain(pedido) && <PagarNovamente pedido={pedido} onPaid={onPaid} />}

      <PedidoItens itens={pedido.itens} pedidoStatus={pedido.status} />
    </>
  )
}

/** Order screen: status of the order and of each debt, updated by polling. */
export function PedidoPage() {
  const { pedidoId = '' } = useParams<keyof RouteParams>()
  const { data: pedido, error, isPolling, restart } = usePedido(pedidoId)

  return (
    <section className="pedido" data-testid="page-pedido">
      <h1>Pedido</h1>
      <p>
        Número do pedido: <code data-testid="pedido-id">{pedidoId}</code>
      </p>

      {pedido === null && isPolling && (
        <p role="status" data-testid="pedido-loading">
          Carregando o pedido…
        </p>
      )}

      {error !== null && error !== undefined && (
        <ErrorMessage
          error={error}
          title="Não foi possível atualizar o pedido"
          onRetry={restart}
        />
      )}

      {pedido !== null && <PedidoDetalhes pedido={pedido} onPaid={restart} />}

      {pedido !== null && isPolling && (
        <p className="pagamento__hint" data-testid="pedido-atualizando">
          Esta tela se atualiza sozinha.
        </p>
      )}

      <p>
        {pedido !== null && (
          <>
            <Link to={paths.consulta(pedido.protocolo)} data-testid="pedido-consulta">
              Ver a consulta
            </Link>{' '}
            ·{' '}
          </>
        )}
        <Link to={paths.home()} data-testid="pedido-nova-consulta">
          Fazer uma nova consulta
        </Link>
      </p>
    </section>
  )
}
