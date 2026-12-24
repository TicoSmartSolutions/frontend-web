/**
 * Custom commands that stub the backend with `cy.intercept`.
 *
 * Every `stub*` command registers the alias named in `ALIAS`, so specs can
 * `cy.wait('@criarConsulta')` and assert the request that was sent.
 *
 * `response` is a Cypress static response (`{statusCode, body, headers,
 * delay}`, see `responses.js`) or a list of them: the Nth call gets the Nth
 * response and the last one repeats.
 *
 * Do not count calls of screens that fetch on mount: React.StrictMode runs
 * the effect twice in the dev server, so a GET may be issued two times. For
 * those, stub again (`cy.stub*` a second time replaces the previous stub) when
 * the scenario must change, instead of relying on a list of responses.
 */

import { API_PATHS, tokenizacaoPath } from './routes'

export const ALIAS = {
  criarConsulta: 'criarConsulta',
  obterConsulta: 'obterConsulta',
  opcoesPagamento: 'opcoesPagamento',
  gatewayCartao: 'gatewayCartao',
  criarPedido: 'criarPedido',
  pagarPedido: 'pagarPedido',
  obterPedido: 'obterPedido',
  tokenizacao: 'tokenizacao',
}

/** The browser may only read these headers of a cross-origin response. */
const EXPOSED_HEADERS = 'Retry-After, X-Trace-Id'

/** Cycles through the responses; the last one repeats. */
function createResponsePicker(response) {
  const responses = Array.isArray(response) ? response : [response]
  let calls = 0
  return () => {
    const picked = responses[Math.min(calls, responses.length - 1)]
    calls += 1
    return picked
  }
}

/** Cypress rejects headers together with `forceNetworkError`. */
function withExposedHeaders(response) {
  if (response.forceNetworkError) {
    return response
  }

  return {
    ...response,
    headers: {
      'access-control-expose-headers': EXPOSED_HEADERS,
      ...response.headers,
    },
  }
}

/** Stubs one HTTP call of `baseUrl` + `path`. */
function stubHttp({ alias, method, baseUrl, path, response }) {
  const nextResponse = createResponsePicker(response)
  const url = `${baseUrl}${path}`
  cy.intercept({ method, url }, (request) => {
    request.reply(withExposedHeaders(nextResponse()))
  }).as(alias)
}

const apiUrl = () => Cypress.expose('API_URL')
const sdkUrl = () => Cypress.expose('GATEWAY_SDK_URL')

function stubApi(alias, method, path, response) {
  stubHttp({ alias, method, baseUrl: apiUrl(), path, response })
}

Cypress.Commands.addAll({
  /** `POST /consultas`. */
  stubCriarConsulta: (response) =>
    stubApi(ALIAS.criarConsulta, 'POST', API_PATHS.consultas, response),

  /** `GET /consultas/{protocolo}`. */
  stubObterConsulta: (protocolo, response) =>
    stubApi(
      ALIAS.obterConsulta,
      'GET',
      API_PATHS.consulta(protocolo),
      response,
    ),

  /** `GET /consultas/{protocolo}/pagamentos`. */
  stubOpcoesPagamento: (protocolo, response) =>
    stubApi(
      ALIAS.opcoesPagamento,
      'GET',
      API_PATHS.opcoesPagamento(protocolo),
      response,
    ),

  /** `GET /pagamentos/gateway-cartao`. */
  stubGatewayCartao: (response) =>
    stubApi(ALIAS.gatewayCartao, 'GET', API_PATHS.gatewayCartao, response),

  /** `POST /pedidos`. */
  stubCriarPedido: (response) =>
    stubApi(ALIAS.criarPedido, 'POST', API_PATHS.pedidos, response),

  /** `POST /pedidos/{id}/pagamentos`. */
  stubPagarPedido: (pedidoId, response) =>
    stubApi(
      ALIAS.pagarPedido,
      'POST',
      API_PATHS.pagarPedido(pedidoId),
      response,
    ),

  /** `GET /pedidos/{id}`. */
  stubObterPedido: (pedidoId, response) =>
    stubApi(ALIAS.obterPedido, 'GET', API_PATHS.pedido(pedidoId), response),

  /** `POST {sdk}/card-gateway/{gatewayId}/tokens` (card tokenization). */
  stubTokenizacao: (gatewayId, response) =>
    stubHttp({
      alias: `${ALIAS.tokenizacao}-${gatewayId}`,
      method: 'POST',
      baseUrl: sdkUrl(),
      path: tokenizacaoPath(gatewayId),
      response,
    }),
})
