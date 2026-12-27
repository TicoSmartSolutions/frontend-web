import {
  MENSAGEM_CONSULTA_EM_ANDAMENTO,
  MENSAGEM_NOVA_CONSULTA,
  PLACA,
  consultaConcluida,
} from '../support/fixtures'
import { HTTP_STATUS, ok } from '../support/responses'
import { ROUTES } from '../support/routes'
import { VIEWPORT_CELULAR, semRolagemHorizontal } from '../support/viewports'

const PROTOCOLO_UUID = '3f2b8c1e-9a4d-4e7b-8c55-1d2e3f4a5b6c'
const PROTOCOLO_DIGITADO = `  ${PROTOCOLO_UUID.toUpperCase()}  `
const PROTOCOLO_FORA_DO_FORMATO = 'PRT-0001'
const MENSAGEM_PROTOCOLO_INVALIDO =
  'Protocolo inválido. Confira o código recebido na consulta.'

/** Same value as `POLLING_INTERVAL_MS` of the app. */
const INTERVALO_POLLING_MS = 2000
const MINIMO_DE_CONSULTAS_AO_SERVIDOR = 2
const TEXTO_PODE_SAIR = 'Você pode sair desta página'

const consultaNovaPendente = {
  protocolo: PROTOCOLO_UUID,
  mensagem: MENSAGEM_NOVA_CONSULTA,
}
const consultaEmAndamento = {
  protocolo: PROTOCOLO_UUID,
  mensagem: MENSAGEM_CONSULTA_EM_ANDAMENTO,
}
const consultaConcluidaDoProtocolo = {
  ...consultaConcluida,
  protocolo: PROTOCOLO_UUID,
}

/** The query keeps running: `POST` and `GET` answer 202. */
function stubConsultaNovaEmAndamento() {
  cy.stubCriarConsulta(ok(consultaNovaPendente, HTTP_STATUS.ACCEPTED))
  cy.stubObterConsulta(
    PROTOCOLO_UUID,
    ok(consultaEmAndamento, HTTP_STATUS.ACCEPTED),
  )
}

/** The query is already running: only `GET` answers 202. */
function stubConsultaJaEmAndamento() {
  cy.stubObterConsulta(
    PROTOCOLO_UUID,
    ok(consultaEmAndamento, HTTP_STATUS.ACCEPTED),
  )
}

/** From now on the API answers the query with the complete result. */
function stubConsultaConcluida() {
  cy.stubObterConsulta(PROTOCOLO_UUID, ok(consultaConcluidaDoProtocolo))
}

/** Types the protocol on the home page and submits it exactly as typed. */
function buscarPorProtocolo(protocolo) {
  cy.visit(ROUTES.home)
  cy.byTestId('protocol-input').type(protocolo)
  cy.byTestId('protocol-submit').click()
}

/** Submits the protocol form with whatever is typed, even if blank. */
function enviarProtocoloAtual() {
  cy.byTestId('protocol-submit').click()
}

/** Number of `GET` calls made so far to follow the query. */
function contarConsultasAoServidor() {
  return cy.get('@obterConsulta.all').its('length')
}

describe('Consulta assíncrona com notificação', () => {
  it('E2E-25 numa consulta nova o cliente vê o aviso de que será notificado e o protocolo até os débitos aparecerem', () => {
    /**
     * O cliente consulta uma placa nova, vê o aviso de que será notificado e o
     * protocolo, e esse aviso continua o mesmo enquanto a tela se atualiza
     * sozinha, até que os débitos apareçam.
     */
    stubConsultaNovaEmAndamento()

    cy.consultarPlaca(PLACA)

    cy.byTestId('consulta-mensagem').should('have.text', MENSAGEM_NOVA_CONSULTA)
    cy.byTestId('consulta-protocolo-pendente').should(
      'have.text',
      PROTOCOLO_UUID,
    )
    cy.byTestId('consulta-loading').should('contain.text', TEXTO_PODE_SAIR)
    cy.get('@obterConsulta.all').should(
      'have.length.at.least',
      MINIMO_DE_CONSULTAS_AO_SERVIDOR,
    )
    cy.byTestId('consulta-mensagem').should('have.text', MENSAGEM_NOVA_CONSULTA)
    cy.byTestId('consulta-protocolo-pendente').should('be.visible')
    stubConsultaConcluida()
    cy.byTestId('consulta-resultado', {
      timeout: INTERVALO_POLLING_MS * 3,
    }).should('be.visible')
    cy.byTestId('consulta-loading').should('not.exist')
  })

  it('E2E-26 buscando pelo protocolo uma consulta em andamento o cliente vê que ela já está em andamento e depois os débitos', () => {
    /**
     * O cliente informa na tela inicial o protocolo de uma consulta que ainda
     * está em andamento, vê o aviso de que ela já está em andamento junto com
     * o protocolo e, quando fica pronta, vê os débitos sem que uma nova
     * consulta seja criada.
     */
    cy.stubCriarConsulta(ok(consultaNovaPendente, HTTP_STATUS.ACCEPTED))
    stubConsultaJaEmAndamento()

    buscarPorProtocolo(PROTOCOLO_UUID)

    cy.location('pathname').should('eq', ROUTES.consulta(PROTOCOLO_UUID))
    cy.byTestId('consulta-mensagem').should(
      'have.text',
      MENSAGEM_CONSULTA_EM_ANDAMENTO,
    )
    cy.byTestId('consulta-protocolo-pendente').should(
      'have.text',
      PROTOCOLO_UUID,
    )
    stubConsultaConcluida()
    cy.byTestId('consulta-resultado', {
      timeout: INTERVALO_POLLING_MS * 3,
    }).should('be.visible')
    cy.get('@criarConsulta.all').should('have.length', 0)
  })

  it('E2E-27 colando o protocolo com espaços e letras maiúsculas o cliente vê os débitos na hora', () => {
    /**
     * O cliente cola o protocolo com espaços nas pontas e letras maiúsculas,
     * a consulta já está pronta e ele vê os débitos logo em seguida, com o
     * protocolo corrigido no endereço.
     */
    cy.stubObterConsulta(PROTOCOLO_UUID, ok(consultaConcluidaDoProtocolo))

    buscarPorProtocolo(PROTOCOLO_DIGITADO)

    cy.location('pathname').should('eq', ROUTES.consulta(PROTOCOLO_UUID))
    cy.byTestId('consulta-resultado').should('be.visible')
    cy.byTestId('debito-row-0').should('contain.text', 'IPVA')
  })

  it('E2E-28 com o protocolo em branco ou fora do formato o cliente vê o aviso e nenhuma consulta é feita', () => {
    /**
     * O cliente tenta ver uma consulta sem informar o protocolo e depois com
     * um código fora do formato, nas duas vezes ele vê o aviso de protocolo
     * inválido, continua na tela inicial e nada é consultado.
     */
    cy.stubObterConsulta(PROTOCOLO_UUID, ok(consultaConcluidaDoProtocolo))
    cy.visit(ROUTES.home)

    enviarProtocoloAtual()

    cy.byTestId('protocol-error').should(
      'have.text',
      MENSAGEM_PROTOCOLO_INVALIDO,
    )
    cy.byTestId('protocol-input').type(PROTOCOLO_FORA_DO_FORMATO)
    enviarProtocoloAtual()
    cy.byTestId('protocol-error').should(
      'have.text',
      MENSAGEM_PROTOCOLO_INVALIDO,
    )
    cy.location('pathname').should('eq', ROUTES.home)
    cy.get('@obterConsulta.all').should('have.length', 0)
  })

  it('E2E-29 saindo da tela durante a consulta ela para de atualizar e, ao consultar a placa de novo, o cliente vê os débitos na hora', () => {
    /**
     * O cliente consulta a placa e, com a consulta ainda em andamento, volta
     * ao início, a tela antiga deixa de verificar o andamento e, ao consultar
     * a mesma placa quando já está pronta, ele vê os débitos na hora.
     */
    // Fake timers make the "wait more than one polling interval" deterministic.
    cy.clock(Date.now(), ['setTimeout', 'clearTimeout'])
    stubConsultaNovaEmAndamento()
    cy.consultarPlaca(PLACA)
    cy.byTestId('consulta-protocolo-pendente').should('be.visible')
    cy.tick(INTERVALO_POLLING_MS)
    cy.get('@obterConsulta.all').should(
      'have.length.at.least',
      MINIMO_DE_CONSULTAS_AO_SERVIDOR,
    )

    cy.contains('a', 'Débitos Veiculares').click()
    cy.byTestId('page-home').should('be.visible')
    contarConsultasAoServidor().then((consultasAoSair) => {
      cy.tick(INTERVALO_POLLING_MS * 3)
      cy.get('@obterConsulta.all').should('have.length', consultasAoSair)
    })

    cy.stubCriarConsulta(ok(consultaConcluidaDoProtocolo))
    stubConsultaConcluida()
    cy.byTestId('plate-input').type(PLACA)
    cy.byTestId('plate-submit').click()

    cy.location('pathname').should('eq', ROUTES.consulta(PROTOCOLO_UUID))
    cy.byTestId('consulta-resultado').should('be.visible')
    cy.byTestId('consulta-loading').should('not.exist')
  })

  it('E2E-30 no celular o cliente vê a tela inicial e a tela de espera sem precisar rolar para o lado', () => {
    /**
     * No celular, o cliente abre a tela inicial e depois consulta uma placa
     * nova, e nas duas telas, inclusive com o aviso e o protocolo, nada fica
     * cortado nem exige rolar para o lado.
     */
    cy.viewport(VIEWPORT_CELULAR)
    stubConsultaNovaEmAndamento()

    cy.visit(ROUTES.home)

    cy.byTestId('protocol-form').should('be.visible')
    semRolagemHorizontal()
    cy.byTestId('plate-input').type(PLACA)
    cy.byTestId('plate-submit').click()
    cy.byTestId('consulta-protocolo-pendente').should('be.visible')
    cy.byTestId('consulta-loading').should('contain.text', TEXTO_PODE_SAIR)
    semRolagemHorizontal()
  })
})
