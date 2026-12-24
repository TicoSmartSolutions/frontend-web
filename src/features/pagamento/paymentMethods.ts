/** Registry of the payment methods, in the order shown to the customer. */

import type { FormaPagamento } from '../../api'
import { cardPaymentMethod } from './cardPaymentMethod'
import type { PaymentMethodStrategy } from './paymentMethod'
import { pixPaymentMethod } from './pixPaymentMethod'

export const PAYMENT_METHODS: Readonly<
  Record<FormaPagamento, PaymentMethodStrategy>
> = {
  PIX: pixPaymentMethod,
  CARTAO_CREDITO: cardPaymentMethod,
}

export const PAYMENT_METHOD_LIST: readonly PaymentMethodStrategy[] = [
  pixPaymentMethod,
  cardPaymentMethod,
]
