/**
 * What the customer can do with an order that has not been paid yet. The
 * rules mirror `POST /pedidos/{id}/pagamentos` of the payments-api: only an
 * order that still waits for payment accepts a new payment, and never while
 * another charge may still go through (pending charge or live PIX code).
 */

import { PEDIDO_STATUS } from '../../api'
import type { Pedido } from '../../api'

/** Whether the order has a PIX copy-and-paste code the customer can pay. */
export function hasPixCode(pedido: Pedido): boolean {
  const code = pedido.pagamento.pix_copia_e_cola
  return code !== undefined && code !== ''
}

/** Whether the order waits for payment. */
function isWaiting(pedido: Pedido): boolean {
  return pedido.status === PEDIDO_STATUS.AGUARDANDO_PAGAMENTO
}

/** Whether the result of the latest charge is still unknown (keep polling). */
export function isConfirmingPayment(pedido: Pedido): boolean {
  return isWaiting(pedido) && pedido.confirmando_pagamento === true
}

/** Whether "Pagar novamente" must be offered (the API would accept it). */
export function canPayAgain(pedido: Pedido): boolean {
  return isWaiting(pedido) && !isConfirmingPayment(pedido) && !hasPixCode(pedido)
}
