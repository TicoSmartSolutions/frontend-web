/** PIX strategy: nothing to fill in, the code is shown on the order page. */

import { FORMA_LABEL } from './labels'
import { PixForm } from './PixForm'
import type { PaymentMethodStrategy } from './paymentMethod'

export const pixPaymentMethod: PaymentMethodStrategy = {
  forma: 'PIX',
  label: FORMA_LABEL.PIX,
  Form: PixForm,
  buildPayment: () => Promise.resolve({ forma: 'PIX' }),
}
