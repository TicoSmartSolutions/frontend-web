/** Single source of the route paths, so screens never hardcode URLs. */

export const ROUTE_PATTERNS = {
  home: '/',
  consulta: '/consultas/:protocolo',
  pagamento: '/consultas/:protocolo/pagamento',
  pedido: '/pedidos/:pedidoId',
} as const

/** Params of each parameterized route, as read by `useParams`. */
export interface RouteParams {
  protocolo: string
  pedidoId: string
}

/** Builders for navigation links; ids are URL-encoded. */
export const paths = {
  home: (): string => ROUTE_PATTERNS.home,
  consulta: (protocolo: string): string =>
    `/consultas/${encodeURIComponent(protocolo)}`,
  pagamento: (protocolo: string): string =>
    `/consultas/${encodeURIComponent(protocolo)}/pagamento`,
  pedido: (pedidoId: string): string =>
    `/pedidos/${encodeURIComponent(pedidoId)}`,
}
