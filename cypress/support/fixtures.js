/**
 * Test data shared by the specs. Everything derives from the JSON files in
 * `cypress/fixtures`, so a value (protocol, plate, totals) lives in one place.
 */

import consulta from '../fixtures/consulta.json'
import gatewayCartaoFixture from '../fixtures/gateway-cartao.json'
import pedidoCartaoFixture from '../fixtures/pedido-cartao.json'
import pedidoPixFixture from '../fixtures/pedido-pix.json'
import tokenCartaoFixture from '../fixtures/token-cartao.json'

export const PLACA = consulta.placa
export const PROTOCOLO = consulta.protocolo

/** `GET /consultas/{protocolo}` 200: debts, summary and payment options. */
export const consultaConcluida = consulta

/** Messages the API gives to a pending query (RN-9), as test data. */
export const MENSAGEM_NOVA_CONSULTA =
  'Em breve você será notificado quando seus débitos estiverem prontos.'
export const MENSAGEM_CONSULTA_EM_ANDAMENTO =
  'Sua consulta já está em andamento. Em breve você será notificado.'

/** 202 of a query still running: protocol and message of the API. */
export const consultaPendente = {
  protocolo: PROTOCOLO,
  mensagem: MENSAGEM_NOVA_CONSULTA,
}

/** 200 of a plate with nothing to pay. */
export const consultaSemDebitos = {
  ...consulta,
  debitos: [],
  resumo: { total_original: 0, total_atualizado: 0 },
  pagamentos: { opcoes: [] },
}

/** 200 whose payment simulation failed (`pagamentos` is null). */
export const consultaSemOpcoes = { ...consulta, pagamentos: null }

/** `GET /consultas/{protocolo}/pagamentos` 200. */
export const opcoesPagamento = consulta.pagamentos

/** Order paid by PIX, waiting for the payment. */
export const pedidoPix = pedidoPixFixture

/** Order paid by card (6x), being settled. */
export const pedidoCartao = pedidoCartaoFixture

/** `GET /pagamentos/gateway-cartao` 200. */
export const gatewayCartao = gatewayCartaoFixture

/** `POST {sdk}/card-gateway/{id}/tokens` 201. */
export const tokenCartao = tokenCartaoFixture
