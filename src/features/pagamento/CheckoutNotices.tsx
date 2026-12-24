import { Link } from 'react-router-dom'
import { API_ERROR_KIND, isApiError } from '../../api'
import type { Pedido } from '../../api'
import { ErrorMessage } from '../../components/ErrorMessage'
import { isTokenizationError } from '../../gateways'
import { paths } from '../../routePaths'

const NETWORK_RESEND_NOTE =
  'Se o pedido já tiver sido criado, ele não será cobrado de novo: reenviamos o mesmo pedido.'

export interface CheckoutErrorNoticeProps {
  error: unknown
  protocolo: string
  /** True when the outcome is unknown and the same attempt can be resent. */
  canResend: boolean
  onResend: () => void
}

/** Hints shown after the standard message, by kind of error. */
function ApiErrorHints({ error, protocolo }: { error: unknown; protocolo: string }) {
  if (!isApiError(error)) {
    return null
  }

  if (error.kind === API_ERROR_KIND.CONFLICT) {
    return (
      <p data-testid="checkout-conflict-hint">
        Esse débito pode já estar em outro pedido, ou a consulta pode ter
        vencido. <Link to={paths.consulta(protocolo)}>Ver a consulta</Link> ou{' '}
        <Link to={paths.home()}>fazer uma nova consulta</Link>.
      </p>
    )
  }
  if (error.kind === API_ERROR_KIND.UNPROCESSABLE) {
    return (
      <p data-testid="checkout-unprocessable-hint">
        Confira os dados do pagamento e tente de novo.
      </p>
    )
  }
  if (error.kind === API_ERROR_KIND.NETWORK) {
    return <p data-testid="checkout-network-hint">{NETWORK_RESEND_NOTE}</p>
  }
  if (error.kind === API_ERROR_KIND.UPSTREAM) {
    return <p data-testid="checkout-upstream-hint">{NETWORK_RESEND_NOTE}</p>
  }
  return null
}

/** Shows why a payment failed: card tokenization or API error (409, 422…). */
export function CheckoutErrorNotice({
  error,
  protocolo,
  canResend,
  onResend,
}: CheckoutErrorNoticeProps) {
  if (isTokenizationError(error)) {
    return (
      <section
        className="error-message"
        role="alert"
        data-testid="tokenization-error"
      >
        <h2 className="error-message__title">Não foi possível validar o cartão</h2>
        <p data-testid="tokenization-error-text">{error.message}</p>
      </section>
    )
  }

  return (
    <div data-testid="checkout-error">
      <ErrorMessage
        error={error}
        title="Não foi possível concluir o pagamento"
        onRetry={canResend ? onResend : undefined}
      />
      <ApiErrorHints error={error} protocolo={protocolo} />
    </div>
  )
}

export interface AwaitingOrderNoticeProps {
  pedidoId: string
}

/** The order exists but is not paid yet: retry here or follow it on its page. */
export function AwaitingOrderNotice({ pedidoId }: AwaitingOrderNoticeProps) {
  return (
    <section role="status" data-testid="checkout-awaiting-order">
      <p>
        Seu pedido já foi criado e ainda não foi pago. Tente o pagamento de novo
        aqui ou acompanhe o pedido:{' '}
        <Link to={paths.pedido(pedidoId)} data-testid="checkout-awaiting-order-link">
          {pedidoId}
        </Link>
        .
      </p>
    </section>
  )
}

export interface DeclinedNoticeProps {
  pedido: Pedido
}

/** The payment was refused; a new attempt creates a new order. */
export function DeclinedNotice({ pedido }: DeclinedNoticeProps) {
  return (
    <section
      className="error-message"
      role="alert"
      data-testid="payment-declined"
    >
      <h2 className="error-message__title">Pagamento recusado</h2>
      <p>
        O pagamento não foi aprovado. Você pode tentar de novo com outro cartão
        ou pagar com PIX.
      </p>
      {pedido.motivo && (
        <p data-testid="payment-declined-reason">Motivo: {pedido.motivo}</p>
      )}
      <p className="error-message__trace">
        Pedido: <Link to={paths.pedido(pedido.pedido_id)}>{pedido.pedido_id}</Link>
      </p>
    </section>
  )
}
