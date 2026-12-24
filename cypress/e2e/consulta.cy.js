import {
  PLACA,
  PROTOCOLO,
  consultaConcluida,
  consultaPendente,
  consultaSemDebitos,
  consultaSemOpcoes,
} from '../support/fixtures'
import { reais } from '../support/format'
import { HTTP_STATUS, erroPadrao, ok } from '../support/responses'
import { ROUTES } from '../support/routes'
import { VIEWPORT_CELULAR, semRolagemHorizontal } from '../support/viewports'

const PLACA_DIGITADA = 'abc-1d23'
const PLACA_INVALIDA = 'ABC12'
const MENSAGEM_PLACA_INVALIDA = 'Placa inválida. Use o formato ABC1234 ou ABC1D23.'
const MENSAGEM_PLACA_OBRIGATORIA = 'Informe a placa do veículo.'

const PROTOCOLO_NOVA_CONSULTA = 'PRT-0002'
const PROTOCOLO_INEXISTENTE = 'PRT-INEXISTENTE'
const ROTA_DESCONHECIDA = '/rota-que-nao-existe'

/** Polling is every 2 s: a polled result may take a little longer. */
const TIMEOUT_POLLING_MS = 10000

const CODIGO_PROVEDORES_INDISPONIVEIS = 'PROVEDORES_INDISPONIVEIS'

/** Opens a plate query that ends right away with the complete result. */
function consultarPlacaComResultadoCompleto(placa) {
  cy.stubCriarConsulta(ok(consultaConcluida))
  cy.stubObterConsulta(PROTOCOLO, ok(consultaConcluida))
  cy.consultarPlaca(placa)
}

/** The API does not know the protocol of the opened address. */
function stubProtocoloInexistente() {
  cy.stubObterConsulta(
    PROTOCOLO_INEXISTENTE,
    erroPadrao(HTTP_STATUS.NOT_FOUND, {
      codigo: 'CONSULTA_NAO_ENCONTRADA',
      mensagem: 'Consulta não encontrada.',
    }),
  )
}

describe('Consulta de débitos pela placa', () => {
  it('E2E-01 digitando a placa em minúsculas e com hífen o cliente vê débitos, resumo e opções de pagamento', () => {
    /**
     * O cliente digita a placa em minúsculas e com hífen, a consulta termina
     * na hora e ele vê os débitos, o resumo com os totais e as opções de
     * pagamento com PIX e parcelas do cartão.
     */
    consultarPlacaComResultadoCompleto(PLACA_DIGITADA)

    cy.wait('@criarConsulta').its('request.body').should('deep.equal', {
      placa: PLACA,
    })
    cy.location('pathname').should('eq', ROUTES.consulta(PROTOCOLO))
    cy.byTestId('consulta-placa').should('have.text', PLACA)
    cy.byTestId('consulta-protocolo').should('have.text', PROTOCOLO)
    cy.byTestId('debito-row-0').should('contain.text', 'IPVA')
    cy.byTestId('debito-row-1').should('contain.text', 'Multa')
    cy.byTestId('resumo-total-original').should(
      'have.text',
      reais('R$ 1.800,50'),
    )
    cy.byTestId('resumo-total-atualizado').should(
      'have.text',
      reais('R$ 2.355,93'),
    )
    cy.byTestId('opcoes-pagamento').should('be.visible')
    cy.byTestId('pix-total').should('have.text', reais('R$ 2.238,13'))
    cy.byTestId('parcela-6').should('have.text', reais('6x de R$ 455,36'))
    cy.byTestId('pagar-button')
      .should('have.attr', 'href')
      .and('include', `/consultas/${PROTOCOLO}/pagamento?opcao=TOTAL`)
  })

  it('E2E-01 no celular, o cliente vê os valores da tabela de débitos sem precisar arrastá-la', () => {
    /**
     * No celular, o cliente consulta a placa e vê a tabela de débitos
     * inteira, sem a coluna do valor atualizado ficar cortada.
     */
    cy.viewport(VIEWPORT_CELULAR)

    consultarPlacaComResultadoCompleto(PLACA_DIGITADA)

    cy.byTestId('debitos-table').should(($tabela) => {
      expect($tabela[0].scrollWidth).to.be.at.most($tabela[0].clientWidth)
    })
  })

  it('E2E-02 com uma placa inválida o cliente vê o aviso de formato e nenhuma consulta é feita', () => {
    /**
     * O cliente digita uma placa fora do formato, ao consultar ele vê o aviso
     * explicando os formatos aceitos, continua na tela inicial e nada é
     * enviado ao servidor.
     */
    cy.stubCriarConsulta(ok(consultaConcluida))

    cy.consultarPlaca(PLACA_INVALIDA)

    cy.byTestId('plate-error').should('have.text', MENSAGEM_PLACA_INVALIDA)
    cy.location('pathname').should('eq', ROUTES.home)
    cy.get('@criarConsulta.all').should('have.length', 0)
  })

  it('E2E-02 com a placa em branco o cliente vê o aviso para informá-la e nenhuma consulta é feita', () => {
    /**
     * O cliente não digita nada e tenta consultar, ele vê o aviso pedindo a
     * placa e nada é enviado ao servidor.
     */
    cy.stubCriarConsulta(ok(consultaConcluida))
    cy.visit(ROUTES.home)

    cy.byTestId('plate-submit').click()

    cy.byTestId('plate-error').should('have.text', MENSAGEM_PLACA_OBRIGATORIA)
    cy.get('@criarConsulta.all').should('have.length', 0)
  })

  it('E2E-03 numa consulta demorada o cliente vê o carregamento e depois o resultado com os débitos', () => {
    /**
     * A consulta ainda não terminou quando o cliente a envia, ele vê a
     * mensagem de carregamento enquanto a tela confere de tempos em tempos e,
     * quando fica pronta, o carregamento some e os débitos aparecem.
     */
    const aindaPendente = ok(consultaPendente, HTTP_STATUS.ACCEPTED)
    cy.stubCriarConsulta(aindaPendente)
    cy.stubObterConsulta(PROTOCOLO, aindaPendente)

    cy.consultarPlaca(PLACA)

    cy.byTestId('consulta-loading').should('be.visible')
    cy.wait('@obterConsulta')
    cy.stubObterConsulta(PROTOCOLO, ok(consultaConcluida))
    cy.byTestId('consulta-resultado', { timeout: TIMEOUT_POLLING_MS }).should(
      'be.visible',
    )
    cy.byTestId('consulta-loading').should('not.exist')
  })

  it('E2E-04 com os provedores fora o cliente tenta de novo e uma nova consulta da mesma placa é feita', () => {
    /**
     * Os provedores estão fora do ar e o cliente vê a mensagem com o código de
     * suporte, ao clicar em tentar novamente uma nova consulta da mesma placa
     * é feita e ele chega ao resultado dela.
     */
    const traceId = 'trace-e2e-provedores'
    cy.stubCriarConsulta([
      ok(consultaPendente, HTTP_STATUS.ACCEPTED),
      ok({ protocolo: PROTOCOLO_NOVA_CONSULTA }, HTTP_STATUS.ACCEPTED),
    ])
    cy.stubObterConsulta(
      PROTOCOLO,
      erroPadrao(HTTP_STATUS.BAD_GATEWAY, {
        codigo: CODIGO_PROVEDORES_INDISPONIVEIS,
        mensagem: 'Os provedores de consulta estão indisponíveis.',
        traceId,
      }),
    )
    cy.stubObterConsulta(
      PROTOCOLO_NOVA_CONSULTA,
      ok({ ...consultaConcluida, protocolo: PROTOCOLO_NOVA_CONSULTA }),
    )
    cy.consultarPlaca(PLACA)
    cy.byTestId('error-message-text').should(
      'have.text',
      'Os provedores de consulta estão indisponíveis.',
    )
    cy.byTestId('error-trace-id').should('have.text', traceId)

    cy.byTestId('error-retry').click()

    cy.get('@criarConsulta.all').should('have.length', 2)
    cy.get('@criarConsulta.all').then((chamadas) => {
      expect(chamadas[1].request.body).to.deep.equal({ placa: PLACA })
    })
    cy.location('pathname').should(
      'eq',
      ROUTES.consulta(PROTOCOLO_NOVA_CONSULTA),
    )
    cy.byTestId('consulta-resultado').should('be.visible')
  })

  it('E2E-05 com muitas consultas seguidas o cliente vê o aviso de limite e quanto esperar', () => {
    /**
     * O cliente fez consultas demais em pouco tempo, ao consultar de novo ele
     * vê o aviso de limite com o tempo de espera, continua na tela inicial e
     * pode tentar outra vez.
     */
    const mensagem = 'Você fez consultas demais. Aguarde para consultar.'
    cy.stubCriarConsulta(
      erroPadrao(HTTP_STATUS.TOO_MANY_REQUESTS, {
        codigo: 'LIMITE_EXCEDIDO',
        mensagem,
        headers: { 'Retry-After': '30' },
      }),
    )

    cy.consultarPlaca(PLACA)

    cy.byTestId('consulta-submit-error')
      .should('contain.text', mensagem)
      .and('contain.text', 'Tente novamente em 30 segundos.')
    cy.location('pathname').should('eq', ROUTES.home)
    cy.byTestId('plate-submit').should('be.enabled')
  })

  it('E2E-05 com erro no servidor o cliente vê a mensagem e o código de suporte', () => {
    /**
     * O servidor falha ao registrar a consulta, o cliente vê a mensagem de
     * erro junto com o código de suporte para informar ao atendimento.
     */
    const traceId = 'trace-e2e-servidor'
    const mensagem = 'Não foi possível registrar a consulta agora.'
    cy.stubCriarConsulta(
      erroPadrao(HTTP_STATUS.SERVER_ERROR, { mensagem, traceId }),
    )

    cy.consultarPlaca(PLACA)

    cy.byTestId('error-message-text').should('have.text', mensagem)
    cy.byTestId('error-trace-id').should('have.text', traceId)
    cy.location('pathname').should('eq', ROUTES.home)
  })

  it('E2E-06 sem opções de pagamento o cliente vê o aviso e, ao tentar de novo, recebe as opções', () => {
    /**
     * Os débitos chegam mas a simulação de pagamento falhou, o cliente vê os
     * débitos com o aviso de opções indisponíveis e, ao tentar novamente,
     * passa a ver as opções de pagamento.
     */
    cy.stubObterConsulta(PROTOCOLO, ok(consultaSemOpcoes))
    cy.visit(ROUTES.consulta(PROTOCOLO))
    cy.byTestId('debitos-table').should('be.visible')
    cy.byTestId('pagamentos-indisponiveis').should('be.visible')
    cy.byTestId('opcoes-pagamento').should('not.exist')
    cy.stubObterConsulta(PROTOCOLO, ok(consultaConcluida))

    cy.byTestId('pagamentos-retry').click()

    cy.wait('@obterConsulta')
    cy.byTestId('opcoes-pagamento').should('be.visible')
    cy.byTestId('pagamentos-indisponiveis').should('not.exist')
  })

  it('E2E-07 numa placa sem débitos o cliente vê o aviso de que nada está em aberto', () => {
    /**
     * A placa consultada não tem IPVA nem multas em aberto, o cliente vê o
     * aviso de nenhum débito encontrado com a placa, sem tabela e sem opções
     * de pagamento.
     */
    cy.stubObterConsulta(PROTOCOLO, ok(consultaSemDebitos))

    cy.visit(ROUTES.consulta(PROTOCOLO))

    cy.byTestId('consulta-empty')
      .should('contain.text', 'Nenhum débito encontrado')
      .and('contain.text', PLACA)
    cy.byTestId('debitos-table').should('not.exist')
    cy.byTestId('opcoes-pagamento').should('not.exist')
  })

  context('Página não encontrada', () => {
    it('E2E-08 com um protocolo que não existe o cliente vê a mensagem de consulta não encontrada e o caminho para uma nova', () => {
      /**
       * O cliente abre o endereço de uma consulta que não existe, ele vê a
       * mensagem de não encontrada e o link para fazer uma nova consulta.
       */
      stubProtocoloInexistente()

      cy.visit(ROUTES.consulta(PROTOCOLO_INEXISTENTE))

      cy.byTestId('consulta-error').should(
        'contain.text',
        'Consulta não encontrada.',
      )
      cy.byTestId('nova-consulta').click()
      cy.location('pathname').should('eq', ROUTES.home)
    })

    it('E2E-08 com um endereço desconhecido o cliente vê a página de não encontrado e volta ao início', () => {
      /**
       * O cliente abre um endereço que o site não tem, ele vê a página de não
       * encontrado e, ao clicar em voltar ao início, chega à tela inicial.
       */
      cy.visit(ROTA_DESCONHECIDA)

      cy.byTestId('page-not-found').should('be.visible')
      cy.contains('a', 'Voltar ao início').click()
      cy.byTestId('page-home').should('be.visible')
    })

    it('E2E-08 no celular, com um protocolo que não existe o cliente vê a mensagem sem a tela rolar para o lado', () => {
      /**
       * No celular, o cliente abre o endereço de uma consulta que não existe e
       * vê a mensagem de não encontrada inteira, sem precisar rolar a tela
       * para o lado.
       */
      stubProtocoloInexistente()
      cy.viewport(VIEWPORT_CELULAR)

      cy.visit(ROUTES.consulta(PROTOCOLO_INEXISTENTE))

      cy.byTestId('consulta-error').should('be.visible')
      semRolagemHorizontal()
    })

    it('E2E-08 no celular, com um endereço desconhecido o cliente vê a página de não encontrado sem a tela rolar para o lado', () => {
      /**
       * No celular, o cliente abre um endereço que o site não tem e vê a
       * página de não encontrado inteira, sem precisar rolar a tela para o
       * lado.
       */
      cy.viewport(VIEWPORT_CELULAR)

      cy.visit(ROTA_DESCONHECIDA)

      cy.byTestId('page-not-found').should('be.visible')
      semRolagemHorizontal()
    })
  })
})
