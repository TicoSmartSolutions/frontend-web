/** PT-BR labels of the enums returned by the API. */

import type {
  FormaPagamento,
  ItemStatus,
  OpcaoPagamento,
  PedidoStatus,
  TipoDebito,
} from '../../api'

export const OPCAO_LABEL: Readonly<Record<OpcaoPagamento, string>> = {
  TOTAL: 'Total (IPVA e multas)',
  SOMENTE_IPVA: 'Somente IPVA',
  SOMENTE_MULTAS: 'Somente multas',
}

export const FORMA_LABEL: Readonly<Record<FormaPagamento, string>> = {
  PIX: 'PIX',
  CARTAO_CREDITO: 'Cartão de crédito',
}

export const TIPO_DEBITO_LABEL: Readonly<Record<TipoDebito, string>> = {
  IPVA: 'IPVA',
  MULTA: 'Multa',
}

export const PEDIDO_STATUS_LABEL: Readonly<Record<PedidoStatus, string>> = {
  AGUARDANDO_PAGAMENTO: 'Aguardando pagamento',
  RECUSADO: 'Pagamento recusado',
  EXPIRADO: 'Expirado',
  EM_LIQUIDACAO: 'Pagamento confirmado, quitando os débitos',
  LIQUIDADO: 'Débitos quitados',
  PENDENCIA_MANUAL: 'Pendência em análise',
}

/** Short explanation of what the customer should expect or do. */
export const PEDIDO_STATUS_HINT: Readonly<Record<PedidoStatus, string>> = {
  AGUARDANDO_PAGAMENTO: 'Estamos aguardando a confirmação do pagamento.',
  RECUSADO: 'O pagamento não foi aprovado e nada foi cobrado dos débitos.',
  EXPIRADO:
    'O prazo para pagar acabou. Se você pagou o PIX depois do prazo, o status será atualizado sozinho. Caso contrário, faça uma nova consulta.',
  EM_LIQUIDACAO:
    'Recebemos o seu pagamento e estamos quitando cada débito, um por vez.',
  LIQUIDADO: 'Todos os débitos do pedido foram quitados.',
  PENDENCIA_MANUAL:
    'O seu pagamento está seguro. Alguns débitos precisam de análise manual e serão resolvidos pela nossa equipe.',
}

export const ITEM_STATUS_LABEL: Readonly<Record<ItemStatus, string>> = {
  PENDENTE: 'Na fila',
  GERANDO_BOLETO: 'Gerando boleto',
  PRONTO: 'Boleto pronto',
  LIQUIDANDO: 'Quitando',
  AGENDADO: 'Agendado',
  LIQUIDADO: 'Quitado',
  MANUAL: 'Análise manual',
}
