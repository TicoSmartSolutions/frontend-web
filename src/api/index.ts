export { apiClient, createApiClient } from './apiClient'
export type { ApiClient, RequestOptions } from './apiClient'
export {
  API_ERROR_CODE,
  API_ERROR_KIND,
  ApiError,
  isApiError,
  isSearchFailedError,
} from './errors'
export type { ApiErrorKind } from './errors'
export {
  ITEM_STATUS,
  PEDIDO_STATUS,
  isConsultaFinal,
  isPedidoFinal,
} from './types'
export type * from './types'
