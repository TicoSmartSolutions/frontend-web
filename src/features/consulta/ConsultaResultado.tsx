import type { Consulta } from '../../api'
import { DebitosTable } from './DebitosTable'
import { OpcoesPagamento } from './OpcoesPagamento'
import { PagamentosIndisponiveis } from './PagamentosIndisponiveis'
import { ResumoCard } from './ResumoCard'
import './consulta.css'

export interface ConsultaResultadoProps {
  consulta: Consulta
  /** Asks the query again, to get the payment options. */
  onRetryPagamentos: () => void
}

/** Final state of a query: empty, or debts + summary + payment options. */
export function ConsultaResultado({
  consulta,
  onRetryPagamentos,
}: ConsultaResultadoProps) {
  const { protocolo, placa, debitos, resumo, pagamentos } = consulta
  const opcoes = pagamentos?.opcoes ?? []

  if (debitos.length === 0) {
    return (
      <section
        className="consulta-vazio"
        aria-live="polite"
        data-testid="consulta-empty"
      >
        <h2>Nenhum débito encontrado</h2>
        <p>
          Não há IPVA nem multas em aberto para a placa{' '}
          <strong>{placa}</strong>.
        </p>
      </section>
    )
  }

  return (
    <div className="consulta-resultado" data-testid="consulta-resultado">
      <p className="consulta-resultado__identificacao">
        Placa <strong data-testid="consulta-placa">{placa}</strong> · Protocolo{' '}
        <code data-testid="consulta-protocolo">{protocolo}</code>
      </p>

      <section aria-labelledby="debitos-titulo">
        <h2 id="debitos-titulo">Débitos</h2>
        <DebitosTable debitos={debitos} />
      </section>

      <ResumoCard resumo={resumo} />

      {opcoes.length > 0 ? (
        <OpcoesPagamento protocolo={protocolo} opcoes={opcoes} />
      ) : (
        <PagamentosIndisponiveis onRetry={onRetryPagamentos} />
      )}
    </div>
  )
}
