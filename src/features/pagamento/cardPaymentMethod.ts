/**
 * Card strategy: asks the payments-api which gateway to use, tokenizes the
 * card directly on that gateway SDK and builds a payload with the token only
 * (RN-19, RN-22).
 */

import { apiClient } from '../../api'
import type { ApiClient, PagamentoRequest } from '../../api'
import { getCardGatewayAdapter } from '../../gateways'
import type { CardGatewayAdapter } from '../../gateways'
import { CardForm } from './CardForm'
import { FORMA_LABEL } from './labels'
import type {
  BuildPaymentContext,
  CardDraft,
  PaymentDraft,
  PaymentMethodStrategy,
} from './paymentMethod'

export interface CardPaymentDeps {
  api: Pick<ApiClient, 'obterGatewayCartao'>
  resolveAdapter: (gatewayId: string) => CardGatewayAdapter
}

function assertCardDraft(draft: PaymentDraft): asserts draft is CardDraft {
  if (draft.forma !== 'CARTAO_CREDITO') {
    throw new TypeError('The card strategy received a draft of another method.')
  }
}

/** Builds the card strategy; dependencies are injectable for fakes. */
export function createCardPaymentMethod(
  deps: CardPaymentDeps,
): PaymentMethodStrategy {
  async function resolveGateway(context: BuildPaymentContext): Promise<string> {
    if (context.gateway !== undefined) {
      return context.gateway
    }
    const { gateway } = await deps.api.obterGatewayCartao({
      signal: context.signal,
    })
    return gateway
  }

  return {
    forma: 'CARTAO_CREDITO',
    label: FORMA_LABEL.CARTAO_CREDITO,
    Form: CardForm,

    async buildPayment(draft, context): Promise<PagamentoRequest> {
      assertCardDraft(draft)

      const gateway = await resolveGateway(context)
      const adapter = deps.resolveAdapter(gateway)
      const token = await adapter.tokenize(draft.card, context.signal)

      return {
        forma: 'CARTAO_CREDITO',
        parcelas: draft.parcelas,
        gateway,
        token_cartao: token,
      }
    },
  }
}

export const cardPaymentMethod: PaymentMethodStrategy =
  createCardPaymentMethod({
    api: apiClient,
    resolveAdapter: getCardGatewayAdapter,
  })
