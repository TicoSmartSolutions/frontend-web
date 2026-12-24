import './consulta.css'

export interface PagamentosIndisponiveisProps {
  onRetry: () => void
}

/** Shown when the debts came but the payment simulation did not. */
export function PagamentosIndisponiveis({
  onRetry,
}: PagamentosIndisponiveisProps) {
  return (
    <section
      className="pagamentos-indisponiveis"
      role="status"
      data-testid="pagamentos-indisponiveis"
    >
      <h2>Opções de pagamento indisponíveis</h2>
      <p>
        Não conseguimos simular o pagamento agora. Seus débitos estão acima;
        tente buscar as opções novamente.
      </p>
      <button
        type="button"
        className="button"
        onClick={onRetry}
        data-testid="pagamentos-retry"
      >
        Tentar novamente
      </button>
    </section>
  )
}
