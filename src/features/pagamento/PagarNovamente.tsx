import { useState } from 'react'
import type { FormaPagamento, Pedido } from '../../api'
import { ErrorMessage } from '../../components/ErrorMessage'
import { ChoiceGroup } from './ChoiceGroup'
import type { Choice } from './ChoiceGroup'
import { CheckoutErrorNotice } from './CheckoutNotices'
import { PAYMENT_METHODS, PAYMENT_METHOD_LIST } from './paymentMethods'
import { useCheckout } from './useCheckout'
import { useOpcoesPagamento } from './useOpcoesPagamento'

const FORMA_CHOICES: readonly Choice<FormaPagamento>[] =
  PAYMENT_METHOD_LIST.map((method) => ({
    value: method.forma,
    label: method.label,
  }))

/** A card failure on one gateway leaves the order ready for another card. */
function defaultForma(pedido: Pedido): FormaPagamento {
  return pedido.proximo_gateway === undefined ? 'PIX' : 'CARTAO_CREDITO'
}

export interface PagarNovamenteProps {
  /** Order that waits for payment and has no payment in progress. */
  pedido: Pedido
  /** Called when the new payment was accepted (the order must be reloaded). */
  onPaid: () => void
}

/**
 * "Pagar novamente": a new payment (PIX or card) on an order that waits for
 * payment but has no live one, reusing the payment forms and strategies. The
 * card data lives in the form memory only (RN-22).
 */
export function PagarNovamente({ pedido, onPaid }: PagarNovamenteProps) {
  const [forma, setForma] = useState<FormaPagamento>(() => defaultForma(pedido))
  const { pagamentos, isLoading, error, reload } = useOpcoesPagamento(
    pedido.protocolo,
  )
  const checkout = useCheckout({
    target: { kind: 'existing', order: pedido },
    onCompleted: onPaid,
  })

  // The simulation of the order's option feeds the forms (PIX total, installments).
  const opcao = pagamentos?.opcoes.find((item) => item.tipo === pedido.opcao)
  const strategy = PAYMENT_METHODS[forma]

  const handleFormaChange = (next: FormaPagamento): void => {
    checkout.discard()
    setForma(next)
  }

  return (
    <section
      className="pagamento__method"
      aria-labelledby="pagar-novamente-title"
      data-testid="pagar-novamente"
    >
      <h2 id="pagar-novamente-title">Pagar novamente</h2>
      <p className="pagamento__hint" data-testid="pagar-novamente-hint">
        O pedido ainda não foi pago e os débitos continuam reservados. Escolha
        como quer pagar.
      </p>

      {isLoading && (
        <p role="status" data-testid="pagar-novamente-loading">
          Carregando as opções de pagamento…
        </p>
      )}

      {error !== null && error !== undefined && (
        <div data-testid="pagar-novamente-options-error">
          <ErrorMessage
            error={error}
            title="Não foi possível carregar as opções de pagamento"
            onRetry={reload}
          />
        </div>
      )}

      {!isLoading && !error && opcao === undefined && (
        <p role="alert" data-testid="pagar-novamente-unavailable">
          Não há opção de pagamento disponível para este pedido agora.
        </p>
      )}

      {opcao !== undefined && (
        <>
          <ChoiceGroup
            legend="Como você quer pagar?"
            name="pagar-novamente-forma"
            value={forma}
            choices={FORMA_CHOICES}
            onChange={handleFormaChange}
            disabled={checkout.isSubmitting}
          />

          {checkout.error !== null && (
            <CheckoutErrorNotice
              error={checkout.error}
              protocolo={pedido.protocolo}
              canResend={checkout.canResend}
              onResend={() => void checkout.resend()}
            />
          )}

          <strategy.Form
            opcao={opcao}
            isSubmitting={checkout.isSubmitting}
            onSubmit={checkout.submit}
            onEdit={checkout.discard}
          />
        </>
      )}
    </section>
  )
}
