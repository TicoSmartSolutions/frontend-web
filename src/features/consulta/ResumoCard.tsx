import type { Resumo } from '../../api'
import { formatBRL } from './formatters'
import './consulta.css'

export interface ResumoCardProps {
  resumo: Resumo
}

/** Totals sent by the API (never summed on the client). */
export function ResumoCard({ resumo }: ResumoCardProps) {
  return (
    <section
      className="resumo"
      aria-labelledby="resumo-titulo"
      data-testid="resumo"
    >
      <h2 id="resumo-titulo">Resumo</h2>
      <dl className="resumo__list">
        <div>
          <dt>Total original</dt>
          <dd data-testid="resumo-total-original">
            {formatBRL(resumo.total_original)}
          </dd>
        </div>
        <div>
          <dt>Total atualizado</dt>
          <dd
            className="resumo__highlight"
            data-testid="resumo-total-atualizado"
          >
            {formatBRL(resumo.total_atualizado)}
          </dd>
        </div>
      </dl>
    </section>
  )
}
