/** Single source of the app routes and API paths used by the specs. */

export const API_PREFIX = '/api/v1'

export const ROUTES = {
  home: '/',
  consulta: (protocolo) => `/consultas/${protocolo}`,
  pagamento: (protocolo, opcao) =>
    `/consultas/${protocolo}/pagamento?opcao=${opcao}`,
  pedido: (pedidoId) => `/pedidos/${pedidoId}`,
}

export const API_PATHS = {
  consultas: `${API_PREFIX}/consultas`,
  consulta: (protocolo) => `${API_PREFIX}/consultas/${protocolo}`,
  opcoesPagamento: (protocolo) =>
    `${API_PREFIX}/consultas/${protocolo}/pagamentos`,
  gatewayCartao: `${API_PREFIX}/pagamentos/gateway-cartao`,
  pedidos: `${API_PREFIX}/pedidos`,
  pedido: (pedidoId) => `${API_PREFIX}/pedidos/${pedidoId}`,
  pagarPedido: (pedidoId) => `${API_PREFIX}/pedidos/${pedidoId}/pagamentos`,
}

/** Path of the card tokenization in the simulated gateway SDK. */
export const tokenizacaoPath = (gatewayId) =>
  `/card-gateway/${gatewayId}/tokens`
