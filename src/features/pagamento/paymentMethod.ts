/**
 * Contract of a payment method (Strategy): what the customer fills in and how
 * it becomes the `pagamento` payload. A new method is a new strategy plus one
 * line in the registry (RNF-8).
 */

import type { ComponentType } from 'react'
import type {
  FormaPagamento,
  OpcaoSimulacao,
  PagamentoRequest,
} from '../../api'
import type { CardData } from '../../gateways'

export interface PixDraft {
  forma: 'PIX'
}

export interface CardDraft {
  forma: 'CARTAO_CREDITO'
  /** Kept in memory only, until the payment is resolved. */
  card: CardData
  parcelas: number
}

/** What the customer filled in; never contains a token or a gateway id. */
export type PaymentDraft = PixDraft | CardDraft

export interface BuildPaymentContext {
  /** Gateway to use instead of asking the API (`proximo_gateway`). */
  gateway?: string
  signal?: AbortSignal
}

export interface PaymentFormProps {
  /** Simulated option the customer is paying. */
  opcao: OpcaoSimulacao
  isSubmitting: boolean
  /**
   * Starts the payment. Resolves with `true` when the sensitive fields can be
   * cleared (the card was consumed), `false` when the customer must fix them.
   */
  onSubmit: (draft: PaymentDraft) => Promise<boolean>
  /** Called when the customer edits a field, discarding a pending attempt. */
  onEdit: () => void
}

export interface PaymentMethodStrategy {
  readonly forma: FormaPagamento
  /** Label shown on the method selector. */
  readonly label: string
  /** Form (and simulation) of the method. */
  readonly Form: ComponentType<PaymentFormProps>
  /** Turns the draft into the `pagamento` payload (tokenizing the card). */
  buildPayment(
    draft: PaymentDraft,
    context: BuildPaymentContext,
  ): Promise<PagamentoRequest>
}
