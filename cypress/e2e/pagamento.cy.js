import {
  PROTOCOLO,
  gatewayCartao,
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
import { ALIAS } from '../support/api-stubs'
import { API_PATHS, ROUTES } from '../support/routes'
import { VIEWPORT_CELULAR, semRolagemHorizontal } from '../support/viewports'

const OPCAO_TOTAL = 'TOTAL'

/** The first render after opening the screen may take longer than a click. */
const TIMEOUT_ABERTURA_MS = 15000

const CAMINHO_PAGAMENTO = `/consultas/${PROTOCOLO}/pagamento`

const GATEWAY_PRINCIPAL = gatewayCartao.gateway
const GATEWAY_PROXIMO = 'card-b'
const TOKEN_PRINCIPAL = tokenCartao.token
const TOKEN_PROXIMO = 'tok_e2e_0002'

const PARCELAS_ESCOLHIDAS = 6
const TEXTO_PARCELA = reais('6x de R$ 455,36')

/** Card as the customer types it (with spaces) and as the SDK must get it. */
const CARTAO_DIGITADO = {
  numero: '4111 1111 1111 1111',
  titular: 'MARIA E SILVA',
  mes: '12',
  ano: '2099',
  cvv: '123',
}
const CORPO_TOKENIZACAO = {
  number: '4111111111111111',
  holder_name: 'MARIA E SILVA',
  expiry_month: 12,
  expiry_year: 2099,
  cvv: '123',
}

const IDEMPOTENCY_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

const MENSAGEM_DEBITO_DUPLICADO =
  'Um dos débitos já está em outro pedido em andamento.'
const MENSAGEM_CONSULTA_VENCIDA =
  'A consulta venceu. Faça uma nova consulta para pagar.'
const MENSAGEM_CARTAO_RECUSADO = 'Cartão recusado pelo emissor.'

const PEDIDO_CRIADO = ok(pedidoPix, HTTP_STATUS.CREATED)
const PEDIDO_CARTAO_CRIADO = ok(pedidoCartao, HTTP_STATUS.CREATED)

/** Order created without charge: the next card gateway must be tried. */
const PEDIDO_AGUARDANDO_PROXIMO_GATEWAY = ok(
  {
    ...pedidoCartao,
    status: 'AGUARDANDO_PAGAMENTO',
    proximo_gateway: GATEWAY_PROXIMO,
  },
  HTTP_STATUS.CREATED,
)

const aliasTokenizacao = (gatewayId) => `${ALIAS.tokenizacao}-${gatewayId}`

/** Opens the payment screen with the options of the query loaded. */
function abrirPagamento(opcao = OPCAO_TOTAL) {
  cy.stubOpcoesPagamento(PROTOCOLO, ok(opcoesPagamento))
  cy.visit(ROUTES.pagamento(PROTOCOLO, opcao))
  aguardarAbertura('form-pix').should('be.visible')
}

/** Waits for an element of the first render of the screen. */
function aguardarAbertura(testId) {
  return cy.get(`[data-testid="${testId}"]`, { timeout: TIMEOUT_ABERTURA_MS })
}

/** The order page the customer lands on after paying. */
function stubPaginaDoPedido(pedido) {
  cy.stubObterPedido(pedido.pedido_id, ok(pedido))
}

/** Card gateway announced by the API and its working tokenization. */
function stubGatewayPrincipalFuncionando() {
  cy.stubGatewayCartao(ok(gatewayCartao))
  cy.stubTokenizacao(
    GATEWAY_PRINCIPAL,
    ok(tokenCartao, HTTP_STATUS.CREATED),
  )
}

function stubTokenizacaoDoProximoGateway(resposta) {
  cy.stubTokenizacao(GATEWAY_PROXIMO, resposta)
}

const tokenizacaoCriada = (token) => ok({ token }, HTTP_STATUS.CREATED)

/** Switches the payment method to card and shows its form. */
function escolherCartao() {
  cy.byTestId('forma-CARTAO_CREDITO').check()
  cy.byTestId('form-cartao').should('be.visible')
}

function preencherCartao(cartao = CARTAO_DIGITADO) {
  cy.byTestId('card-number').type(cartao.numero)
  cy.byTestId('card-holderName').type(cartao.titular)
  cy.byTestId('card-expiryMonth').type(cartao.mes)
  cy.byTestId('card-expiryYear').type(cartao.ano)
  cy.byTestId('card-cvv').type(cartao.cvv)
}

/** Opens the screen and fills a valid card with 6 installments. */
function prepararPagamentoComCartao() {
  abrirPagamento()
  escolherCartao()
  preencherCartao()
  cy.byTestId('card-parcelas').select(String(PARCELAS_ESCOLHIDAS))
}

const pagamentoComCartao = (gateway, token) => ({
  forma: 'CARTAO_CREDITO',
  parcelas: PARCELAS_ESCOLHIDAS,
  gateway,
  token_cartao: token,
})

const chaveDaTentativa = ({ request }) => request.headers['idempotency-key']

/** Asserts the card data is not in the address, history or browser storage. */
function cartaoNaoFicouNoNavegador() {
  cy.window().then((win) => {
    const rastros = [
      win.location.href,
      JSON.stringify(win.history.state),
      JSON.stringify(win.localStorage),
      JSON.stringify(win.sessionStorage),
    ].join('|')
    expect(rastros).not.to.contain(CORPO_TOKENIZACAO.number)
    expect(rastros).not.to.contain(CARTAO_DIGITADO.numero)
  })
}

/**
 * `POST /pedidos` answers `falha` until `recuperar()` is called, then answers
 * `sucesso`. It does not count calls: the browser may retry a dropped
 * connection by itself.
 */
function stubCriarPedidoComFalhaAteRecuperar(falha, sucesso) {
  const servidor = { falhando: true }
  cy.intercept(
    { method: 'POST', url: `${Cypress.expose('API_URL')}${API_PATHS.pedidos}` },
    (request) => request.reply(servidor.falhando ? falha : sucesso),
  ).as(ALIAS.criarPedido)
  return {
    /** Queued as a command: it must run after the steps before it. */
    recuperar: () =>
      cy.then(() => {
        servidor.falhando = false
      }),
  }
}

/** Every order request sent so far carries the same key and body. */
function todosOsEnviosSaoOMesmo() {
  cy.get('@criarPedido.all').then((envios) => {
    expect(envios.length).to.be.at.least(2)
    const [primeiro, ...reenvios] = envios
    expect(chaveDaTentativa(primeiro)).to.match(IDEMPOTENCY_KEY_PATTERN)
    reenvios.forEach((reenvio) => {
      expect(chaveDaTentativa(reenvio)).to.eq(chaveDaTentativa(primeiro))
      expect(reenvio.request.body).to.deep.eq(primeiro.request.body)
    })
  })
}

/**
 * Pays with PIX, the first answer is a failure with unknown outcome; once
 * the server recovers the customer tries again and the resend must carry the
 * same key and body.
 */
function pagarPixERepetirAposFalha({ falha, dica }) {
  const servidor = stubCriarPedidoComFalhaAteRecuperar(falha, PEDIDO_CRIADO)
  stubPaginaDoPedido(pedidoPix)
  abrirPagamento()

  cy.byTestId('pay-submit').click()

  cy.byTestId(dica).should('be.visible')
  servidor.recuperar()
  cy.byTestId('error-retry').click()

  cy.location('pathname').should('eq', ROUTES.pedido(pedidoPix.pedido_id))
  todosOsEnviosSaoOMesmo()
}

describe('Pagamento do pedido', () => {
  it('E2E-09 pagando por PIX o cliente cria o pedido com uma chave de idempotência e vê o código para pagar', () => {
    /**
     * O cliente escolhe pagar o total por PIX, confirma e é levado ao pedido,
     * onde vê o código copia e cola e a validade; o pedido é pedido uma única
     * vez, com uma chave que identifica essa tentativa.
     */
    cy.stubCriarPedido(PEDIDO_CRIADO)
    stubPaginaDoPedido(pedidoPix)
    abrirPagamento()

    cy.byTestId('pix-total').should('have.text', reais('R$ 2.238,13'))
    cy.byTestId('pay-submit').click()

    cy.wait('@criarPedido').then(({ request }) => {
      expect(request.headers['idempotency-key']).to.match(
        IDEMPOTENCY_KEY_PATTERN,
      )
      expect(request.body).to.deep.eq({
        protocolo: PROTOCOLO,
        opcao: OPCAO_TOTAL,
        pagamento: { forma: 'PIX' },
      })
    })
    cy.location('pathname').should('eq', ROUTES.pedido(pedidoPix.pedido_id))
    cy.byTestId('pedido-id').should('have.text', pedidoPix.pedido_id)
    cy.byTestId('pix-code').should(
      'have.value',
      pedidoPix.pagamento.pix_copia_e_cola,
    )
    cy.byTestId('pix-expira-em').should('be.visible')
  })

  it('E2E-09 dando dois cliques seguidos em gerar PIX o cliente cria um único pedido', () => {
    /**
     * O cliente clica duas vezes seguidas em gerar PIX enquanto o pedido está
     * sendo criado, e só um pedido é criado e ele vê o código do PIX.
     */
    cy.stubCriarPedido({ ...PEDIDO_CRIADO, delay: 500 })
    stubPaginaDoPedido(pedidoPix)
    abrirPagamento()

    cy.byTestId('pay-submit').dblclick()

    cy.location('pathname').should('eq', ROUTES.pedido(pedidoPix.pedido_id))
    cy.byTestId('pix-code').should('be.visible')
    cy.get('@criarPedido.all').should('have.length', 1)
  })

  it('E2E-10 pagando com cartão os dados vão só para a validação do cartão e o pedido leva apenas o código de segurança gerado', () => {
    /**
     * O cliente paga em 6 parcelas com um cartão válido: o número do cartão é
     * enviado somente ao serviço que valida cartões, o pedido recebe apenas o
     * código gerado por ele e nada do cartão fica no endereço nem guardado no
     * navegador.
     */
    stubGatewayPrincipalFuncionando()
    cy.stubCriarPedido(PEDIDO_CARTAO_CRIADO)
    stubPaginaDoPedido(pedidoCartao)
    prepararPagamentoComCartao()

    cy.byTestId('pay-submit').click()

    cy.wait(`@${aliasTokenizacao(GATEWAY_PRINCIPAL)}`).then(({ request }) => {
      expect(request.url).to.eq(
        `${Cypress.expose('GATEWAY_SDK_URL')}/card-gateway/${GATEWAY_PRINCIPAL}/tokens`,
      )
      expect(request.body).to.deep.eq(CORPO_TOKENIZACAO)
    })
    cy.wait('@criarPedido').then(({ request }) => {
      expect(request.body).to.deep.eq({
        protocolo: PROTOCOLO,
        opcao: OPCAO_TOTAL,
        pagamento: pagamentoComCartao(GATEWAY_PRINCIPAL, TOKEN_PRINCIPAL),
      })
      expect(JSON.stringify(request.body)).not.to.contain(
        CORPO_TOKENIZACAO.number,
      )
    })
    cy.location('pathname').should('eq', ROUTES.pedido(pedidoCartao.pedido_id))
    cartaoNaoFicouNoNavegador()
  })

  it('E2E-10 quando o cartão é recusado o cliente continua na tela de pagamento e vê o motivo', () => {
    /**
     * O cliente paga com cartão e o pagamento é recusado, ele continua na
     * tela de pagamento, vê o aviso de pagamento recusado com o motivo e o
     * link do pedido.
     */
    stubGatewayPrincipalFuncionando()
    cy.stubCriarPedido(
      ok(
        {
          ...pedidoCartao,
          status: 'RECUSADO',
          motivo: MENSAGEM_CARTAO_RECUSADO,
        },
        HTTP_STATUS.CREATED,
      ),
    )
    prepararPagamentoComCartao()

    cy.byTestId('pay-submit').click()

    cy.byTestId('payment-declined').should('be.visible')
    cy.byTestId('payment-declined-reason').should(
      'contain.text',
      MENSAGEM_CARTAO_RECUSADO,
    )
    cy.location('pathname').should('eq', CAMINHO_PAGAMENTO)
  })

  it('E2E-11 com o cartão todo preenchido errado o cliente vê o erro de cada campo e nada é enviado', () => {
    /**
     * O cliente preenche o cartão com número curto, sem nome, mês 13, ano
     * inválido e código curto; ao pagar, ele vê o aviso em cada campo e nada
     * é enviado nem para validar o cartão nem para criar o pedido.
     */
    stubGatewayPrincipalFuncionando()
    cy.stubCriarPedido(PEDIDO_CARTAO_CRIADO)
    abrirPagamento()
    escolherCartao()
    preencherCartao({
      numero: '1234',
      titular: ' ',
      mes: '13',
      ano: '99',
      cvv: '12',
    })

    cy.byTestId('pay-submit').click()

    cy.byTestId('card-number-error').should(
      'have.text',
      'Informe o número do cartão, de 12 a 19 dígitos.',
    )
    cy.byTestId('card-holderName-error').should(
      'have.text',
      'Informe o nome como está no cartão.',
    )
    cy.byTestId('card-expiryMonth-error').should(
      'have.text',
      'Informe o mês de validade, de 1 a 12.',
    )
    cy.byTestId('card-expiryYear-error').should(
      'have.text',
      'Informe o ano de validade com 4 dígitos.',
    )
    cy.byTestId('card-cvv-error').should(
      'have.text',
      'Informe o código de segurança (3 ou 4 dígitos).',
    )
    cy.get('@gatewayCartao.all').should('have.length', 0)
    cy.get(`@${aliasTokenizacao(GATEWAY_PRINCIPAL)}.all`).should(
      'have.length',
      0,
    )
    cy.get('@criarPedido.all').should('have.length', 0)
  })

  it('E2E-11 com o cartão vencido o cliente vê o aviso de cartão vencido e nada é enviado', () => {
    /**
     * O cliente preenche um cartão com a validade já passada, ao pagar ele vê
     * o aviso de cartão vencido e nada é enviado.
     */
    stubGatewayPrincipalFuncionando()
    cy.stubCriarPedido(PEDIDO_CARTAO_CRIADO)
    abrirPagamento()
    escolherCartao()
    preencherCartao({ ...CARTAO_DIGITADO, mes: '01', ano: '2020' })

    cy.byTestId('pay-submit').click()

    cy.byTestId('card-expiryYear-error').should(
      'have.text',
      'O cartão está vencido.',
    )
    cy.get('@criarPedido.all').should('have.length', 0)
    cy.get(`@${aliasTokenizacao(GATEWAY_PRINCIPAL)}.all`).should(
      'have.length',
      0,
    )
  })

  it('E2E-12 com o gateway do cartão fora o cliente tem o cartão validado no próximo gateway e o mesmo pedido é cobrado', () => {
    /**
     * O primeiro serviço de cartão está fora do ar, então o pedido é criado
     * sem cobrança e indica o próximo; o cartão é validado nele e o mesmo
     * pedido é cobrado, sem criar um segundo, e o cliente vai para o pedido.
     */
    stubGatewayPrincipalFuncionando()
    stubTokenizacaoDoProximoGateway(tokenizacaoCriada(TOKEN_PROXIMO))
    cy.stubCriarPedido(PEDIDO_AGUARDANDO_PROXIMO_GATEWAY)
    cy.stubPagarPedido(pedidoCartao.pedido_id, ok(pedidoCartao))
    stubPaginaDoPedido(pedidoCartao)
    prepararPagamentoComCartao()

    cy.byTestId('pay-submit').click()

    cy.wait('@criarPedido').then((criacao) => {
      cy.wait(`@${aliasTokenizacao(GATEWAY_PROXIMO)}`)
        .its('request.body')
        .should('deep.eq', CORPO_TOKENIZACAO)
      cy.wait('@pagarPedido').then((cobranca) => {
        expect(cobranca.request.body).to.deep.eq(
          pagamentoComCartao(GATEWAY_PROXIMO, TOKEN_PROXIMO),
        )
        expect(chaveDaTentativa(cobranca)).to.match(IDEMPOTENCY_KEY_PATTERN)
        expect(chaveDaTentativa(cobranca)).not.to.eq(chaveDaTentativa(criacao))
      })
    })
    cy.location('pathname').should('eq', ROUTES.pedido(pedidoCartao.pedido_id))
    cy.get('@criarPedido.all').should('have.length', 1)
  })

  it('E2E-13 se o cartão não puder ser validado no próximo gateway o cliente tenta de novo e o mesmo pedido é cobrado', () => {
    /**
     * O pedido foi criado e a validação do cartão no próximo serviço falha, o
     * cliente vê o aviso com o link do pedido; ao tentar de novo o mesmo
     * pedido é cobrado, sem criar outro, e ele vai para o pedido.
     */
    stubGatewayPrincipalFuncionando()
    stubTokenizacaoDoProximoGateway(erroPadrao(HTTP_STATUS.SERVER_ERROR))
    cy.stubCriarPedido(PEDIDO_AGUARDANDO_PROXIMO_GATEWAY)
    cy.stubPagarPedido(pedidoCartao.pedido_id, ok(pedidoCartao))
    stubPaginaDoPedido(pedidoCartao)
    prepararPagamentoComCartao()

    cy.byTestId('pay-submit').click()

    cy.wait(`@${aliasTokenizacao(GATEWAY_PROXIMO)}`)
    cy.byTestId('tokenization-error').should('be.visible')
    cy.byTestId('checkout-awaiting-order-link')
      .should('have.text', pedidoCartao.pedido_id)
      .and('have.attr', 'href', ROUTES.pedido(pedidoCartao.pedido_id))
    cy.get('@pagarPedido.all').should('have.length', 0)

    stubTokenizacaoDoProximoGateway(tokenizacaoCriada(TOKEN_PROXIMO))
    cy.byTestId('pay-submit').click()

    cy.wait('@pagarPedido')
      .its('request.body')
      .should('deep.eq', pagamentoComCartao(GATEWAY_PROXIMO, TOKEN_PROXIMO))
    cy.location('pathname').should('eq', ROUTES.pedido(pedidoCartao.pedido_id))
    cy.get('@criarPedido.all').should('have.length', 1)
  })

  it('E2E-14 sem resposta do servidor o cliente tenta de novo e o mesmo pedido é reenviado com a mesma chave', () => {
    /**
     * O servidor não responde ao pedido de PIX, o cliente vê o aviso de que o
     * pedido não será cobrado duas vezes e, ao tentar de novo, o mesmo pedido
     * é reenviado com a mesma chave e os mesmos dados, e ele vê o código.
     */
    pagarPixERepetirAposFalha({
      falha: FALHA_DE_REDE,
      dica: 'checkout-network-hint',
    })
  })

  it('E2E-14 com erro 502 o cliente tenta de novo e o mesmo pedido é reenviado com a mesma chave', () => {
    /**
     * O servidor responde que o serviço de pagamento está com problema
     * (indisponível), o cliente tenta de novo e o mesmo pedido é reenviado com
     * a mesma chave e os mesmos dados, e ele vê o código do PIX.
     */
    pagarPixERepetirAposFalha({
      falha: erroPadrao(HTTP_STATUS.BAD_GATEWAY),
      dica: 'checkout-upstream-hint',
    })
  })

  it('E2E-14 com erro 504 o cliente tenta de novo e o mesmo pedido é reenviado com a mesma chave', () => {
    /**
     * O serviço de pagamento demora demais para responder, o cliente tenta de
     * novo e o mesmo pedido é reenviado com a mesma chave e os mesmos dados, e
     * ele vê o código do PIX.
     */
    pagarPixERepetirAposFalha({
      falha: erroPadrao(HTTP_STATUS.GATEWAY_TIMEOUT),
      dica: 'checkout-upstream-hint',
    })
  })

  it('E2E-14 pagando com cartão e sem resposta do servidor o reenvio usa o mesmo código do cartão, sem validá-lo de novo', () => {
    /**
     * O cliente paga com cartão e o servidor não responde, ao tentar de novo o
     * mesmo pedido é reenviado com a mesma chave e o mesmo código do cartão,
     * sem validar o cartão outra vez.
     */
    stubGatewayPrincipalFuncionando()
    const servidor = stubCriarPedidoComFalhaAteRecuperar(
      FALHA_DE_REDE,
      PEDIDO_CARTAO_CRIADO,
    )
    stubPaginaDoPedido(pedidoCartao)
    prepararPagamentoComCartao()

    cy.byTestId('pay-submit').click()

    cy.byTestId('checkout-network-hint').should('be.visible')
    servidor.recuperar()
    cy.byTestId('error-retry').click()

    cy.location('pathname').should('eq', ROUTES.pedido(pedidoCartao.pedido_id))
    todosOsEnviosSaoOMesmo()
    cy.get('@criarPedido.all').then((envios) => {
      envios.forEach(({ request }) => {
        expect(request.body.pagamento.token_cartao).to.eq(TOKEN_PRINCIPAL)
      })
    })
    cy.get(`@${aliasTokenizacao(GATEWAY_PRINCIPAL)}.all`).should(
      'have.length',
      1,
    )
  })

  it('E2E-14 quando o pedido é rejeitado por dados inválidos não há reenvio e a nova tentativa usa uma chave nova', () => {
    /**
     * O servidor rejeita os dados do pagamento, o cliente vê o aviso para
     * conferir os dados, sem a opção de reenviar; ao pagar de novo, é uma
     * tentativa nova, com chave nova.
     */
    cy.stubCriarPedido([
      erroPadrao(HTTP_STATUS.UNPROCESSABLE),
      PEDIDO_CRIADO,
    ])
    stubPaginaDoPedido(pedidoPix)
    abrirPagamento()

    cy.byTestId('pay-submit').click()

    cy.wait('@criarPedido').then((primeira) => {
      cy.byTestId('checkout-unprocessable-hint').should('be.visible')
      cy.byTestId('error-retry').should('not.exist')
      cy.byTestId('pay-submit').click()
      cy.wait('@criarPedido').then((segunda) => {
        expect(chaveDaTentativa(segunda)).to.match(IDEMPOTENCY_KEY_PATTERN)
        expect(chaveDaTentativa(segunda)).not.to.eq(chaveDaTentativa(primeira))
      })
    })
    cy.location('pathname').should('eq', ROUTES.pedido(pedidoPix.pedido_id))
  })

  it('E2E-15 quando o débito já está em outro pedido o cliente vê a mensagem, o código de suporte e o atalho para a consulta', () => {
    /**
     * O cliente tenta pagar um débito que já está em outro pedido, ele vê a
     * mensagem informada pelo sistema com o código de suporte e os atalhos
     * para rever a consulta ou fazer uma nova, e continua na tela de
     * pagamento.
     */
    cy.stubCriarPedido(
      erroPadrao(HTTP_STATUS.CONFLICT, {
        codigo: 'DEBITO_EM_OUTRO_PEDIDO',
        mensagem: MENSAGEM_DEBITO_DUPLICADO,
      }),
    )
    abrirPagamento()

    cy.byTestId('pay-submit').click()

    cy.byTestId('error-message-text').should(
      'have.text',
      MENSAGEM_DEBITO_DUPLICADO,
    )
    cy.byTestId('error-trace-id').should('be.visible')
    cy.byTestId('checkout-conflict-hint')
      .should('contain.text', 'já estar em outro pedido')
      .find('a')
      .first()
      .should('have.attr', 'href', ROUTES.consulta(PROTOCOLO))
    cy.byTestId('error-retry').should('not.exist')
  })

  it('E2E-15 quando a consulta venceu ao pagar o cliente vê a mensagem de consulta vencida e o atalho para a consulta', () => {
    /**
     * O cliente confirma o pagamento depois que a consulta venceu, ele vê a
     * mensagem de consulta vencida com o código de suporte e o atalho para
     * fazer uma nova consulta.
     */
    cy.stubCriarPedido(
      erroPadrao(HTTP_STATUS.CONFLICT, {
        codigo: 'CONSULTA_VENCIDA',
        mensagem: MENSAGEM_CONSULTA_VENCIDA,
      }),
    )
    abrirPagamento()

    cy.byTestId('pay-submit').click()

    cy.byTestId('error-message-text').should(
      'have.text',
      MENSAGEM_CONSULTA_VENCIDA,
    )
    cy.byTestId('error-trace-id').should('be.visible')
    cy.byTestId('checkout-conflict-hint')
      .find('a')
      .last()
      .should('have.attr', 'href', ROUTES.home)
  })

  it('E2E-15 abrindo o pagamento de uma consulta vencida o cliente vê a mensagem e não consegue pagar', () => {
    /**
     * O cliente abre a tela de pagamento de uma consulta que já venceu, ele vê
     * a mensagem informada pelo sistema com os atalhos para rever a consulta
     * ou fazer uma nova, e não vê nenhuma forma de pagamento.
     */
    cy.stubOpcoesPagamento(
      PROTOCOLO,
      erroPadrao(HTTP_STATUS.CONFLICT, {
        codigo: 'CONSULTA_VENCIDA',
        mensagem: MENSAGEM_CONSULTA_VENCIDA,
      }),
    )

    cy.visit(ROUTES.pagamento(PROTOCOLO, OPCAO_TOTAL))

    aguardarAbertura('pagamento-options-error')
      .should('contain.text', MENSAGEM_CONSULTA_VENCIDA)
      .and('contain.text', 'fazer uma nova consulta')
    cy.byTestId('form-pix').should('not.exist')
    cy.byTestId('form-cartao').should('not.exist')
  })

  it('E2E-16 no celular o cliente paga com cartão parcelado e vê a parcela escolhida no pedido', () => {
    /**
     * No celular, o cliente escolhe pagar com cartão em 6 parcelas, vê o valor
     * da parcela na lista, paga e no pedido vê a forma de pagamento com as 6
     * parcelas, sem a página rolar para o lado.
     */
    cy.viewport(VIEWPORT_CELULAR)
    stubGatewayPrincipalFuncionando()
    cy.stubCriarPedido(PEDIDO_CARTAO_CRIADO)
    stubPaginaDoPedido(pedidoCartao)
    prepararPagamentoComCartao()

    cy.byTestId('card-parcelas')
      .find('option:selected')
      .should('have.text', TEXTO_PARCELA)
    semRolagemHorizontal()
    cy.byTestId('pay-submit').click()

    cy.wait('@criarPedido')
      .its('request.body.pagamento.parcelas')
      .should('eq', PARCELAS_ESCOLHIDAS)
    cy.location('pathname').should('eq', ROUTES.pedido(pedidoCartao.pedido_id))
    cy.byTestId('pedido-resumo').should('contain.text', TEXTO_PARCELA)
    semRolagemHorizontal()
  })
})
