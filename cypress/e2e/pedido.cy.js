import { ALIAS } from '../support/api-stubs'
import {
  PROTOCOLO,
  opcoesPagamento,
  pedidoCartao,
  pedidoPix,
  tokenCartao,
} from '../support/fixtures'
import { reais } from '../support/format'
import {
  FALHA_DE_REDE,
  HTTP_STATUS,
  erroPadrao,
  ok,
} from '../support/responses'
import { API_PATHS, ROUTES } from '../support/routes'
import { VIEWPORT_CELULAR, semRolagemHorizontal } from '../support/viewports'

const PEDIDO_ID = pedidoPix.pedido_id
const PEDIDO_INEXISTENTE = 'PED-INEXISTENTE'

/** The screen polls every 2 s: a polled change may take a little longer. */
const TIMEOUT_POLLING_MS = 10000

const STATUS = {
  aguardando: 'AGUARDANDO_PAGAMENTO',
  recusado: 'RECUSADO',
  expirado: 'EXPIRADO',
  emLiquidacao: 'EM_LIQUIDACAO',
  liquidado: 'LIQUIDADO',
  pendenciaManual: 'PENDENCIA_MANUAL',
}

const ITEM_STATUS = {
  liquidado: 'LIQUIDADO',
  manual: 'MANUAL',
}

const TEXTO_STATUS = {
  aguardando: 'Aguardando pagamento',
  recusado: 'Pagamento recusado',
  expirado: 'Expirado',
  emLiquidacao: 'Pagamento confirmado, quitando os débitos',
  liquidado: 'Débitos quitados',
  pendenciaManual: 'Pendência em análise',
}

const TEXTO_ITEM = {
  liquidado: 'Quitado',
  manual: 'Análise manual',
}

const GATEWAY_PROXIMO = 'card-b'
const ALIAS_TOKENIZACAO_PROXIMO = `@${ALIAS.tokenizacao}-${GATEWAY_PROXIMO}`
const PARCELAS_ESCOLHIDAS = 6

const CARTAO_DIGITADO = {
  number: '4111111111111111',
  holder: 'MARIA TESTE',
  month: '12',
  year: '2099',
  cvv: '123',
}

const MOTIVO_RECUSA = 'Cartão recusado pelo emissor.'
const MOTIVO_ITEM_MANUAL = 'Valor do boleto mudou e precisa de análise.'
const MENSAGEM_PEDIDO_INEXISTENTE = 'Pedido não encontrado.'
const MENSAGEM_REDE =
  'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.'

/** Pedido que aguarda pagamento, sem cobrança em andamento. */
const pedidoSemCobranca = {
  ...pedidoPix,
  pagamento: { forma: 'CARTAO_CREDITO' },
}

/** Pedido que aguarda um novo cartão no próximo gateway. */
const pedidoCartaoIndisponivel = {
  ...pedidoSemCobranca,
  proximo_gateway: GATEWAY_PROXIMO,
}

/** Pedido PIX cujo código não vale mais. */
const pedidoPixSemCodigo = {
  ...pedidoPix,
  pagamento: { forma: 'PIX', expira_em: '2024-01-01T00:00:00Z' },
}

/** Cobrança do cartão com resultado ainda desconhecido. */
const pedidoConfirmandoPagamento = {
  ...pedidoSemCobranca,
  confirmando_pagamento: true,
}

const pedidoEmLiquidacao = { ...pedidoCartao, pedido_id: PEDIDO_ID }

const pedidoLiquidado = {
  ...pedidoPix,
  status: STATUS.liquidado,
  itens: pedidoPix.itens.map((item) => ({
    ...item,
    status: ITEM_STATUS.liquidado,
  })),
}

const pedidoPendenciaManual = {
  ...pedidoCartao,
  pedido_id: PEDIDO_ID,
  status: STATUS.pendenciaManual,
  itens: [
    { ...pedidoCartao.itens[0], status: ITEM_STATUS.liquidado },
    {
      ...pedidoCartao.itens[1],
      status: ITEM_STATUS.manual,
      motivo: MOTIVO_ITEM_MANUAL,
    },
  ],
}

const pedidoRecusado = {
  ...pedidoSemCobranca,
  status: STATUS.recusado,
  motivo: MOTIVO_RECUSA,
}

/** The API answers the order and the payment options of its query. */
function stubPedido(pedido) {
  cy.stubObterPedido(pedido.pedido_id, ok(pedido))
  cy.stubOpcoesPagamento(PROTOCOLO, ok(opcoesPagamento))
}

/**
 * The order is `antes` until the new payment is accepted, then `depois`.
 * The payment answers `depois`; the order screen polling cannot see the change
 * before the payment, so the form stays on screen while the customer types.
 */
function stubPedidoQueMudaAoPagar(antes, depois) {
  const apiUrl = Cypress.expose('API_URL')
  let pago = false
  cy.stubOpcoesPagamento(PROTOCOLO, ok(opcoesPagamento))
  cy.intercept(
    { method: 'GET', url: `${apiUrl}${API_PATHS.pedido(antes.pedido_id)}` },
    (request) => request.reply(ok(pago ? depois : antes)),
  ).as(ALIAS.obterPedido)
  cy.intercept(
    { method: 'POST', url: `${apiUrl}${API_PATHS.pagarPedido(antes.pedido_id)}` },
    (request) => {
      pago = true
      request.reply(ok(depois))
    },
  ).as(ALIAS.pagarPedido)
}

/** Opens the order screen of an order the API knows. */
function abrirPedido(pedido, visitOptions) {
  stubPedido(pedido)
  cy.visit(ROUTES.pedido(pedido.pedido_id), visitOptions)
}

/** Opens the order screen, whose order changes once it is paid again. */
function abrirPedidoParaPagarNovamente(antes, depois) {
  stubPedidoQueMudaAoPagar(antes, depois)
  cy.visit(ROUTES.pedido(antes.pedido_id))
}

function digitarCartao() {
  cy.byTestId('card-number').type(CARTAO_DIGITADO.number)
  cy.byTestId('card-holderName').type(CARTAO_DIGITADO.holder)
  cy.byTestId('card-expiryMonth').type(CARTAO_DIGITADO.month)
  cy.byTestId('card-expiryYear').type(CARTAO_DIGITADO.year)
  cy.byTestId('card-cvv').type(CARTAO_DIGITADO.cvv)
  cy.byTestId('card-parcelas').select(String(PARCELAS_ESCOLHIDAS))
}

function statusDoPedido() {
  return cy.byTestId('pedido-status', { timeout: TIMEOUT_POLLING_MS })
}

describe('Acompanhamento do pedido', () => {
  context('Pedido pago por PIX', () => {
    it('E2E-17 o cliente vê o código do PIX para copiar e até quando ele vale, e ao copiar recebe a confirmação', () => {
      /**
       * O pedido está aguardando o pagamento por PIX, o cliente vê o código
       * para copiar e o prazo de validade, ao clicar em copiar o código é
       * levado para a área de transferência e ele vê a confirmação.
       */
      abrirPedido(pedidoPix, {
        onBeforeLoad: (win) => {
          cy.stub(win.navigator.clipboard, 'writeText')
            .resolves()
            .as('copiarCodigo')
        },
      })

      cy.byTestId('pix-expira-em').should('contain.text', 'O código vale até')
      cy.byTestId('pix-code').should(
        'have.value',
        pedidoPix.pagamento.pix_copia_e_cola,
      )
      cy.byTestId('pix-copy').click()

      cy.get('@copiarCodigo').should(
        'have.been.calledOnceWith',
        pedidoPix.pagamento.pix_copia_e_cola,
      )
      cy.byTestId('pix-copy-status').should('have.text', 'Código copiado.')
      cy.byTestId('pagar-novamente').should('not.exist')
    })

    it('E2E-17 a tela se atualiza sozinha até o pedido ficar liquidado e então para de atualizar', () => {
      /**
       * O cliente acompanha o pedido pago por PIX, a tela se atualiza sozinha
       * quando o pagamento é confirmado e depois quando os débitos são
       * quitados, e ao final o código do PIX some e a tela deixa de avisar
       * que está atualizando.
       */
      abrirPedido(pedidoPix)
      statusDoPedido().should('have.text', TEXTO_STATUS.aguardando)
      cy.byTestId('pedido-atualizando').should('be.visible')
      cy.byTestId('pix-payment').should('be.visible')

      stubPedido(pedidoEmLiquidacao)
      statusDoPedido().should('have.text', TEXTO_STATUS.emLiquidacao)
      cy.byTestId('pix-payment').should('not.exist')

      stubPedido(pedidoLiquidado)
      statusDoPedido().should('have.text', TEXTO_STATUS.liquidado)
      cy.byTestId('pedido-item-status').each((item) => {
        cy.wrap(item).should('have.text', TEXTO_ITEM.liquidado)
      })
      cy.byTestId('pedido-atualizando').should('not.exist')
    })
  })

  it('E2E-18 num pedido com item em pendência manual o cliente vê o motivo do item', () => {
    /**
     * Um dos débitos do pedido precisa de análise da equipe, o cliente vê a
     * situação de pendência em análise e, no débito afetado, o motivo, sem
     * ver o aviso de pagar de novo.
     */
    abrirPedido(pedidoPendenciaManual)

    cy.byTestId('pedido-status').should('have.text', TEXTO_STATUS.pendenciaManual)
    cy.byTestId('pedido-item')
      .eq(0)
      .find('[data-testid="pedido-item-status"]')
      .should('have.text', TEXTO_ITEM.liquidado)
    cy.byTestId('pedido-item')
      .eq(1)
      .should('contain.text', TEXTO_ITEM.manual)
      .and('contain.text', MOTIVO_ITEM_MANUAL)
    cy.byTestId('pedido-item-motivo').should('have.length', 1)
    cy.byTestId('pagar-novamente').should('not.exist')
  })

  it('E2E-19 com o pagamento em confirmação o cliente não pode pagar de novo e a tela segue atualizando', () => {
    /**
     * O cartão foi cobrado mas o resultado ainda é desconhecido, o cliente
     * vê o aviso de que estamos confirmando o pagamento, sem a opção de pagar
     * de novo, e quando a confirmação chega a tela se atualiza sozinha.
     */
    abrirPedido(pedidoConfirmandoPagamento)

    cy.byTestId('pedido-confirmando')
      .should('contain.text', 'Estamos confirmando o seu pagamento')
    cy.byTestId('pagar-novamente').should('not.exist')
    cy.byTestId('pedido-atualizando').should('be.visible')
    cy.get(`@${ALIAS.opcoesPagamento}.all`).should('have.length', 0)

    stubPedido(pedidoEmLiquidacao)
    statusDoPedido().should('have.text', TEXTO_STATUS.emLiquidacao)
    cy.byTestId('pedido-confirmando').should('not.exist')
    cy.byTestId('pagar-novamente').should('not.exist')
  })

  context('Pagar novamente', () => {
    it('E2E-20 com o cartão indisponível o cliente paga novamente com o cartão no próximo gateway', () => {
      /**
       * O cartão falhou no gateway anterior e o pedido aguarda um novo
       * cartão, o cliente preenche os dados, a tokenização acontece direto no
       * próximo gateway, o pedido recebe só o token e a tela passa a mostrar
       * o pagamento confirmado.
       */
      cy.stubTokenizacao(GATEWAY_PROXIMO, ok(tokenCartao, HTTP_STATUS.CREATED))
      cy.stubGatewayCartao(ok({ gateway: 'card-a' }))
      abrirPedidoParaPagarNovamente(pedidoCartaoIndisponivel, pedidoEmLiquidacao)
      cy.byTestId('form-cartao').should('be.visible')
      cy.byTestId('form-pix').should('not.exist')
      digitarCartao()

      cy.byTestId('pay-submit').click()

      cy.wait(ALIAS_TOKENIZACAO_PROXIMO)
        .its('request.body')
        .should('deep.equal', {
          number: CARTAO_DIGITADO.number,
          holder_name: CARTAO_DIGITADO.holder,
          expiry_month: Number(CARTAO_DIGITADO.month),
          expiry_year: Number(CARTAO_DIGITADO.year),
          cvv: CARTAO_DIGITADO.cvv,
        })
      cy.wait(`@${ALIAS.pagarPedido}`).then(({ request }) => {
        expect(request.body).to.deep.equal({
          forma: 'CARTAO_CREDITO',
          parcelas: PARCELAS_ESCOLHIDAS,
          gateway: GATEWAY_PROXIMO,
          token_cartao: tokenCartao.token,
        })
        expect(request.headers['idempotency-key']).to.be.a('string').and.not
          .be.empty
        expect(JSON.stringify(request.body)).not.to.contain(
          CARTAO_DIGITADO.number,
        )
      })
      cy.get(`@${ALIAS.gatewayCartao}.all`).should('have.length', 0)
      statusDoPedido().should('have.text', TEXTO_STATUS.emLiquidacao)
      cy.byTestId('pagar-novamente').should('not.exist')
    })

    it('E2E-21 num pedido de cartão sem cobrança o cliente paga novamente com PIX e recebe um novo código', () => {
      /**
       * O pedido aguarda pagamento mas não tem cobrança em andamento, o
       * cliente escolhe pagar com PIX, vê o total com desconto, confirma e a
       * tela mostra o novo código para copiar.
       */
      abrirPedidoParaPagarNovamente(pedidoSemCobranca, pedidoPix)
      cy.byTestId('pagar-novamente').should('be.visible')
      cy.byTestId('pix-total').should(
        'have.text',
        reais('R$ 2.238,13'),
      )

      cy.byTestId('pay-submit').click()

      cy.wait(`@${ALIAS.pagarPedido}`).then(({ request }) => {
        expect(request.body).to.deep.equal({ forma: 'PIX' })
        expect(request.headers['idempotency-key']).to.be.a('string').and.not
          .be.empty
      })
      cy.byTestId('pix-code').should(
        'have.value',
        pedidoPix.pagamento.pix_copia_e_cola,
      )
      cy.byTestId('pagar-novamente').should('not.exist')
    })

    it('E2E-21 num pedido de PIX com o código vencido o cliente paga novamente com PIX e recebe um novo código', () => {
      /**
       * O código do PIX do pedido já não vale, o cliente vê a opção de pagar
       * novamente sem nenhum código na tela, gera um novo PIX e passa a ver o
       * código novo para copiar.
       */
      abrirPedidoParaPagarNovamente(pedidoPixSemCodigo, pedidoPix)
      cy.byTestId('pix-payment').should('not.exist')
      cy.byTestId('form-pix').should('be.visible')

      cy.byTestId('pay-submit').click()

      cy.wait(`@${ALIAS.pagarPedido}`)
        .its('request.body')
        .should('deep.equal', { forma: 'PIX' })
      cy.byTestId('pix-code').should(
        'have.value',
        pedidoPix.pagamento.pix_copia_e_cola,
      )
      cy.byTestId('pagar-novamente').should('not.exist')
    })
  })

  context('Pedido que não pode ser pago de novo', () => {
    it('E2E-22 num pedido recusado o cliente vê o motivo e não vê a opção de pagar de novo', () => {
      /**
       * O pagamento do pedido foi recusado, o cliente vê a situação de
       * pagamento recusado com o motivo, sem código de PIX nem opção de pagar
       * de novo, e a tela deixa de atualizar.
       */
      abrirPedido(pedidoRecusado)

      cy.byTestId('pedido-status').should('have.text', TEXTO_STATUS.recusado)
      cy.byTestId('pedido-motivo').should('contain.text', MOTIVO_RECUSA)
      cy.byTestId('pedido-item-status').each((item) => {
        cy.wrap(item).should('have.text', 'Não quitado')
      })
      cy.byTestId('pagar-novamente').should('not.exist')
      cy.byTestId('pix-payment').should('not.exist')
      cy.byTestId('pedido-atualizando').should('not.exist')
    })

    it('E2E-22 num pedido de cartão expirado o cliente vê a situação e o caminho para uma nova consulta, sem pagar de novo', () => {
      /**
       * O prazo do pedido pago com cartão acabou, o cliente vê a situação de
       * expirado com a orientação de fazer uma nova consulta, sem a opção de
       * pagar de novo.
       */
      abrirPedido({ ...pedidoSemCobranca, status: STATUS.expirado })

      cy.byTestId('pedido-status').should('have.text', TEXTO_STATUS.expirado)
      cy.byTestId('pedido-status-hint').should(
        'contain.text',
        'faça uma nova consulta',
      )
      cy.byTestId('pagar-novamente').should('not.exist')
      cy.byTestId('pedido-nova-consulta').click()
      cy.location('pathname').should('eq', ROUTES.home)
    })

    it('E2E-22 num pedido de PIX expirado o cliente vê que o código expirou, sem poder copiá-lo nem pagar de novo', () => {
      /**
       * O prazo do pedido pago por PIX acabou, o cliente vê o aviso de que o
       * código expirou, sem o código para copiar e sem a opção de pagar de
       * novo.
       */
      abrirPedido({ ...pedidoPix, status: STATUS.expirado })

      cy.byTestId('pedido-status').should('have.text', TEXTO_STATUS.expirado)
      cy.byTestId('pix-expira-em').should('contain.text', 'O código expirou em')
      cy.byTestId('pedido-item-status').each((item) => {
        cy.wrap(item).should('have.text', 'Não quitado')
      })
      cy.byTestId('pix-code').should('not.exist')
      cy.byTestId('pix-copy').should('not.exist')
      cy.byTestId('pagar-novamente').should('not.exist')
    })
  })

  context('Falhas ao carregar o pedido', () => {
    it('E2E-23 com um pedido que não existe o cliente vê a mensagem com o código de suporte e o caminho para uma nova consulta', () => {
      /**
       * O cliente abre o endereço de um pedido que não existe, ele vê a
       * mensagem de não encontrado com o código de suporte e o link para
       * fazer uma nova consulta.
       */
      cy.stubObterPedido(
        PEDIDO_INEXISTENTE,
        erroPadrao(HTTP_STATUS.NOT_FOUND, {
          codigo: 'PEDIDO_NAO_ENCONTRADO',
          mensagem: MENSAGEM_PEDIDO_INEXISTENTE,
        }),
      )

      cy.visit(ROUTES.pedido(PEDIDO_INEXISTENTE))

      cy.byTestId('error-message-text').should(
        'have.text',
        MENSAGEM_PEDIDO_INEXISTENTE,
      )
      cy.byTestId('error-trace-id').should('be.visible')
      cy.byTestId('pedido-nova-consulta').click()
      cy.location('pathname').should('eq', ROUTES.home)
    })

    it('E2E-23 sem conexão o cliente vê a mensagem e, ao tentar de novo, passa a ver o pedido', () => {
      /**
       * O servidor não responde ao abrir o pedido, o cliente vê a mensagem de
       * falha de conexão e, ao clicar em tentar novamente com a conexão de
       * volta, passa a ver o pedido.
       */
      cy.stubObterPedido(PEDIDO_ID, FALHA_DE_REDE)
      cy.stubOpcoesPagamento(PROTOCOLO, ok(opcoesPagamento))
      cy.visit(ROUTES.pedido(PEDIDO_ID))
      cy.byTestId('error-message-text').should('have.text', MENSAGEM_REDE)
      cy.byTestId('pedido-resumo').should('not.exist')
      stubPedido(pedidoPix)

      cy.byTestId('error-retry').click()

      cy.byTestId('pedido-resumo').should('be.visible')
      cy.byTestId('error-message').should('not.exist')
      cy.byTestId('pedido-status').should('have.text', TEXTO_STATUS.aguardando)
    })
  })

  it('E2E-24 no celular o cliente acompanha a situação e os itens do pedido sem a tela rolar para o lado', () => {
    /**
     * No celular, o cliente abre um pedido em quitação e vê a situação, o
     * valor total e cada débito com seu valor e situação, sem precisar rolar
     * a tela para o lado.
     */
    cy.viewport(VIEWPORT_CELULAR)

    abrirPedido(pedidoEmLiquidacao)

    cy.byTestId('pedido-status').should('have.text', TEXTO_STATUS.emLiquidacao)
    cy.byTestId('pedido-valor-total').should(
      'have.text',
      reais('R$ 2.732,16'),
    )
    cy.byTestId('pedido-item').should('have.length', pedidoEmLiquidacao.itens.length)
    cy.byTestId('pedido-item')
      .eq(0)
      .should('be.visible')
      .and('contain.text', 'IPVA')
      .and('contain.text', reais('R$ 1.800,00'))
      .and('contain.text', 'Gerando boleto')
    cy.byTestId('pedido-item')
      .eq(1)
      .should('be.visible')
      .and('contain.text', 'Multa')
      .and('contain.text', 'Na fila')
    semRolagemHorizontal()
  })
})
