import type { Debito } from '../../api'
import { debitoLabel, formatBRL, formatDate } from './formatters'
import './consulta.css'

export interface DebitosTableProps {
  debitos: Debito[]
}

/** Debts of the query. The wrapper scrolls horizontally on narrow screens. */
export function DebitosTable({ debitos }: DebitosTableProps) {
  return (
    <div className="table-scroll" data-testid="debitos-table">
      <table className="debitos-table">
        <caption className="consulta-sr-only">Débitos encontrados</caption>
        <thead>
          <tr>
            <th scope="col">Tipo</th>
            <th scope="col">Vencimento</th>
            <th scope="col" className="debitos-table__number">
              Dias de atraso
            </th>
            <th scope="col" className="debitos-table__number">
              Valor original
            </th>
            <th scope="col" className="debitos-table__number">
              Valor atualizado
            </th>
          </tr>
        </thead>
        <tbody>
          {debitos.map((debito, index) => (
            <tr
              key={`${debito.tipo}-${debito.vencimento}-${index}`}
              data-testid={`debito-row-${index}`}
            >
              <th scope="row">{debitoLabel(debito.tipo)}</th>
              <td>
                <time dateTime={debito.vencimento}>
                  {formatDate(debito.vencimento)}
                </time>
              </td>
              <td className="debitos-table__number">{debito.dias_atraso}</td>
              <td className="debitos-table__number">
                {formatBRL(debito.valor_original)}
              </td>
              <td className="debitos-table__number">
                {formatBRL(debito.valor_atualizado)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
