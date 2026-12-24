/** Facade over the public api-gateway endpoints (plan section 9.2). */

import { API_ERROR_KIND, ApiError } from './errors'
import { fetchTransport } from './httpTransport'
import type { HttpTransport } from './httpTransport'
import { withTraceId } from './traceDecorator'
import type {
  Consulta,
  ConsultaPendente,
  CriarPedidoRequest,
  GatewayCartao,
  PagamentoRequest,
  Pagamentos,
  Pedido,
  ResultadoConsulta,
} from './types'

const API_PREFIX = '/api/v1'
const HTTP_ACCEPTED = 202
const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key'

/** Options shared by every call. */
export interface RequestOptions {
  /** Cancels the call (e.g. when the screen unmounts). */
  signal?: AbortSignal
}

/** Public operations of the api-gateway used by the screens. */
export interface ApiClient {
  /** `POST /consultas`: 200 → concluida, 202 → pendente. */
  criarConsulta(placa: string, options?: RequestOptions): Promise<ResultadoConsulta>
  /** `GET /consultas/{protocolo}`: 200 → concluida, 202 → pendente. */
  obterConsulta(protocolo: string, options?: RequestOptions): Promise<ResultadoConsulta>
  /** `GET /consultas/{protocolo}/pagamentos`: retry after `pagamentos: null`. */
  obterOpcoesPagamento(protocolo: string, options?: RequestOptions): Promise<Pagamentos>
  /** `GET /pagamentos/gateway-cartao`: gateway to tokenize the card on. */
  obterGatewayCartao(options?: RequestOptions): Promise<GatewayCartao>
  /** `POST /pedidos`: `idempotencyKey` is one UUID per payment attempt. */
  criarPedido(
    request: CriarPedidoRequest,
    idempotencyKey: string,
    options?: RequestOptions,
  ): Promise<Pedido>
  /** `POST /pedidos/{id}/pagamentos`: new attempt on an existing order. */
  pagarPedido(
    pedidoId: string,
    pagamento: PagamentoRequest,
    idempotencyKey: string,
    options?: RequestOptions,
  ): Promise<Pedido>
  /** `GET /pedidos/{id}`. */
  obterPedido(pedidoId: string, options?: RequestOptions): Promise<Pedido>
}

function consultaPath(protocolo: string): string {
  return `${API_PREFIX}/consultas/${encodeURIComponent(protocolo)}`
}

function pedidoPath(pedidoId: string): string {
  return `${API_PREFIX}/pedidos/${encodeURIComponent(pedidoId)}`
}

/** Guards against a missing key: it would break the duplicate-order guard. */
function idempotencyHeaders(idempotencyKey: string): Record<string, string> {
  if (idempotencyKey.trim() === '') {
    throw new TypeError('The Idempotency-Key must not be empty.')
  }
  return { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey }
}

/** A 2xx with an unexpected body is treated as an upstream failure. */
function unexpectedBodyError(status: number, traceId: string | null): ApiError {
  return new ApiError({ kind: API_ERROR_KIND.UPSTREAM, status, traceId })
}

/**
 * Builds the facade on top of a transport. The default instance uses the
 * fetch transport decorated with the trace id; tests can inject a fake.
 */
export function createApiClient(transport: HttpTransport): ApiClient {
  /** Sends a request and returns the typed body of a 2xx response. */
  async function send<T>(
    request: Parameters<HttpTransport>[0],
  ): Promise<{ status: number; data: T }> {
    const response = await transport(request)
    if (response.body === undefined || response.body === null) {
      throw unexpectedBodyError(response.status, response.traceId)
    }
    return { status: response.status, data: response.body as T }
  }

  async function requestConsulta(
    request: Parameters<HttpTransport>[0],
  ): Promise<ResultadoConsulta> {
    const { status, data } = await send<Consulta | ConsultaPendente>(request)
    return status === HTTP_ACCEPTED
      ? { situacao: 'pendente', consulta: data as ConsultaPendente }
      : { situacao: 'concluida', consulta: data as Consulta }
  }

  async function requestData<T>(
    request: Parameters<HttpTransport>[0],
  ): Promise<T> {
    return (await send<T>(request)).data
  }

  return {
    criarConsulta: (placa, options) =>
      requestConsulta({
        method: 'POST',
        path: `${API_PREFIX}/consultas`,
        body: { placa },
        signal: options?.signal,
      }),

    obterConsulta: (protocolo, options) =>
      requestConsulta({
        method: 'GET',
        path: consultaPath(protocolo),
        signal: options?.signal,
      }),

    obterOpcoesPagamento: (protocolo, options) =>
      requestData<Pagamentos>({
        method: 'GET',
        path: `${consultaPath(protocolo)}/pagamentos`,
        signal: options?.signal,
      }),

    obterGatewayCartao: (options) =>
      requestData<GatewayCartao>({
        method: 'GET',
        path: `${API_PREFIX}/pagamentos/gateway-cartao`,
        signal: options?.signal,
      }),

    criarPedido: async (request, idempotencyKey, options) =>
      requestData<Pedido>({
        method: 'POST',
        path: `${API_PREFIX}/pedidos`,
        body: request,
        headers: idempotencyHeaders(idempotencyKey),
        signal: options?.signal,
      }),

    pagarPedido: async (pedidoId, pagamento, idempotencyKey, options) =>
      requestData<Pedido>({
        method: 'POST',
        path: `${pedidoPath(pedidoId)}/pagamentos`,
        body: pagamento,
        headers: idempotencyHeaders(idempotencyKey),
        signal: options?.signal,
      }),

    obterPedido: (pedidoId, options) =>
      requestData<Pedido>({
        method: 'GET',
        path: pedidoPath(pedidoId),
        signal: options?.signal,
      }),
  }
}

/** Single client instance used by every screen and hook. */
export const apiClient: ApiClient = createApiClient(withTraceId(fetchTransport))
