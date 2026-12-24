import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import type { OpcaoPagamento, OpcaoSimulacao } from '../../api'
import { formatBRL, formatParcela, opcaoLabel } from './formatters'
import { pagamentoLink } from './links'
import './consulta.css'

export interface OpcoesPagamentoProps {
  protocolo: string
  opcoes: OpcaoSimulacao[]
}

/**
 * Payment options simulated by the API: the customer picks one, sees the PIX
 * price and the card installments, and goes to the payment page.
 */
export function OpcoesPagamento({ protocolo, opcoes }: OpcoesPagamentoProps) {
  const groupName = useId()
  const [selectedTipo, setSelectedTipo] = useState<OpcaoPagamento | null>(null)

  // Falls back to the first option if nothing (or a stale option) is chosen.
  const selected =
    opcoes.find((opcao) => opcao.tipo === selectedTipo) ?? opcoes[0]

  if (selected === undefined) {
    return null
  }

  return (
    <section
      className="opcoes"
      aria-labelledby="opcoes-titulo"
      data-testid="opcoes-pagamento"
    >
      <h2 id="opcoes-titulo">Como você quer pagar?</h2>

      <fieldset className="opcoes__escolha">
        <legend>Escolha o que pagar</legend>
        {opcoes.map((opcao) => (
          <label
            key={opcao.tipo}
            className="opcoes__opcao"
            data-testid={`opcao-${opcao.tipo}`}
          >
            <input
              type="radio"
              name={groupName}
              value={opcao.tipo}
              checked={opcao.tipo === selected.tipo}
              onChange={() => setSelectedTipo(opcao.tipo)}
              data-testid={`opcao-radio-${opcao.tipo}`}
            />
            <span className="opcoes__nome">{opcaoLabel(opcao.tipo)}</span>
            <span className="opcoes__valor">{formatBRL(opcao.valor_base)}</span>
          </label>
        ))}
      </fieldset>

      <div className="opcoes__formas" data-testid="opcao-detalhe">
        <section aria-labelledby="forma-pix-titulo" className="forma">
          <h3 id="forma-pix-titulo">PIX com desconto</h3>
          <p className="forma__destaque" data-testid="pix-total">
            {formatBRL(selected.pix.total_com_desconto)}
          </p>
        </section>

        <section aria-labelledby="forma-cartao-titulo" className="forma">
          <h3 id="forma-cartao-titulo">Cartão de crédito</h3>
          <ul className="parcelas" data-testid="parcelas-list">
            {selected.cartao_credito.parcelas.map((parcela) => (
              <li
                key={parcela.quantidade}
                data-testid={`parcela-${parcela.quantidade}`}
              >
                {formatParcela(parcela.quantidade, parcela.valor_parcela)}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Link
        className="button opcoes__pagar"
        to={pagamentoLink(protocolo, selected.tipo)}
        data-testid="pagar-button"
      >
        Ir para o pagamento
      </Link>
    </section>
  )
}
