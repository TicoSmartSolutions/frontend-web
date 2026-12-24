import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { API_ERROR_KIND, isApiError } from '../api'
import type { FormaPagamento, OpcaoPagamento } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { ChoiceGroup } from '../features/pagamento/ChoiceGroup'
import type { Choice } from '../features/pagamento/ChoiceGroup'
import {
  AwaitingOrderNotice,
  CheckoutErrorNotice,
  DeclinedNotice,
} from '../features/pagamento/CheckoutNotices'
import { formatCurrency } from '../features/pagamento/format'
import { OPCAO_LABEL } from '../features/pagamento/labels'
import { parseOpcao } from '../features/pagamento/opcao'
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LIST,
} from '../features/pagamento/paymentMethods'
import { useCheckout } from '../features/pagamento/useCheckout'
import { useOpcoesPagamento } from '../features/pagamento/useOpcoesPagamento'
import { paths } from '../routePaths'
import type { RouteParams } from '../routePaths'
import '../features/pagamento/pagamento.css'

const DEFAULT_FORMA: FormaPagamento = 'PIX'

const FORMA_CHOICES: readonly Choice<FormaPagamento>[] =
  PAYMENT_METHOD_LIST.map((method) => ({
    value: method.forma,
    label: method.label,
  }))

/** Options that cannot be paid (expired or pending query, unknown protocol). */
function OptionsError({
  error,
  protocolo,
  onRetry,
}: {
  error: unknown
  protocolo: string
  onRetry: () => void
}) {
  const isBlocked =
    isApiError(error) &&
    (error.kind === API_ERROR_KIND.CONFLICT ||
      error.kind === API_ERROR_KIND.NOT_FOUND)

  return (
    <div data-testid="pagamento-options-error">
      <ErrorMessage
        error={error}
        title="Não foi possível carregar as opções de pagamento"
        onRetry={onRetry}
      />
      {isBlocked && (
        <p>
          A consulta pode ainda estar em andamento ou ter vencido.{' '}
          <Link to={paths.consulta(protocolo)}>Ver a consulta</Link> ou{' '}
          <Link to={paths.home()}>fazer uma nova consulta</Link>.
        </p>
      )}
    </div>
  )
}

/** Payment screen: pick the option, then pay with PIX or card. */
export function PagamentoPage() {
  const { protocolo = '' } = useParams<keyof RouteParams>()
  const [searchParams, setSearchParams] = useSearchParams()
  const [forma, setForma] = useState<FormaPagamento>(DEFAULT_FORMA)
  const { pagamentos, isLoading, error, reload } = useOpcoesPagamento(protocolo)

  // The URL is the source of truth; an unknown or missing option falls back
  // to the first one offered.
  const opcoes = pagamentos?.opcoes ?? []
  const requested = parseOpcao(searchParams.get('opcao'))
  const selected = opcoes.find((item) => item.tipo === requested) ?? opcoes[0]

  const strategy = PAYMENT_METHODS[forma]
  const checkout = useCheckout({
    target:
      selected === undefined
        ? null
        : { kind: 'new', protocolo, opcao: selected.tipo },
  })

  const handleOpcaoChange = (tipo: OpcaoPagamento): void => {
    checkout.discard()
    setSearchParams({ opcao: tipo }, { replace: true })
  }

  const handleFormaChange = (next: FormaPagamento): void => {
    checkout.discard()
    setForma(next)
  }

  const opcaoChoices: Choice<OpcaoPagamento>[] = opcoes.map((item) => ({
    value: item.tipo,
    label: OPCAO_LABEL[item.tipo],
    detail: `Valor atualizado: ${formatCurrency(item.valor_base)}`,
  }))

  return (
    <section className="pagamento" data-testid="page-pagamento">
      <h1>Pagamento</h1>
      <p>
        Protocolo: <code data-testid="pagamento-protocolo">{protocolo}</code>
      </p>

      {isLoading && (
        <p role="status" data-testid="pagamento-loading">
          Carregando as opções de pagamento…
        </p>
      )}

      {error !== null && error !== undefined && (
        <OptionsError error={error} protocolo={protocolo} onRetry={reload} />
      )}

      {!isLoading && !error && selected === undefined && (
        <p role="alert" data-testid="pagamento-empty">
          Não há débitos disponíveis para pagamento nesta consulta.
        </p>
      )}

      {selected !== undefined && (
        <>
          <ChoiceGroup
            legend="O que você quer pagar?"
            name="opcao"
            value={selected.tipo}
            choices={opcaoChoices}
            onChange={handleOpcaoChange}
            // Once the order exists, its debts are held: only it can be paid.
            disabled={checkout.isSubmitting || checkout.awaitingOrderId !== null}
          />

          <ChoiceGroup
            legend="Como você quer pagar?"
            name="forma"
            value={forma}
            choices={FORMA_CHOICES}
            onChange={handleFormaChange}
            disabled={checkout.isSubmitting}
          />

          {checkout.awaitingOrderId !== null && (
            <AwaitingOrderNotice pedidoId={checkout.awaitingOrderId} />
          )}
          {checkout.declined && <DeclinedNotice pedido={checkout.declined} />}
          {checkout.error !== null && (
            <CheckoutErrorNotice
              error={checkout.error}
              protocolo={protocolo}
              canResend={checkout.canResend}
              onResend={() => void checkout.resend()}
            />
          )}

          <section
            className="pagamento__method"
            aria-labelledby="pagamento-method-title"
          >
            <h2 id="pagamento-method-title">{strategy.label}</h2>
            <strategy.Form
              opcao={selected}
              isSubmitting={checkout.isSubmitting}
              onSubmit={checkout.submit}
              onEdit={checkout.discard}
            />
          </section>
        </>
      )}

      <p>
        <Link to={paths.consulta(protocolo)} data-testid="pagamento-voltar">
          Voltar à consulta
        </Link>
      </p>
    </section>
  )
}
