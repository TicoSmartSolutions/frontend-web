/**
 * Payment flow of one customer intention: create the order (or take an
 * existing one that waits for payment), and while the API hands over a
 * `proximo_gateway`, tokenize again and charge it (RN-19).
 *
 * Idempotency: every attempt owns one `Idempotency-Key` (UUID) and one
 * request body. After an unknown outcome (network error, 502 or 504) the
 * attempt is kept, so resending it uses exactly the same key and body; after
 * any other outcome the next attempt gets a new key.
 *
 * The flow also remembers the order that still waits for a new charge (for
 * instance when the tokenization on the fallback gateway failed), so the
 * customer retries on that order instead of creating a second one. Card data
 * and tokens stay in this object (memory only), only while they can still be
 * needed, and are never logged.
 */

import { API_ERROR_KIND, PEDIDO_STATUS, isApiError } from '../../api'
import type {
  ApiClient,
  FormaPagamento,
  OpcaoPagamento,
  PagamentoRequest,
  Pedido,
} from '../../api'
import { generateIdempotencyKey } from './idempotencyKey'
import type { PaymentDraft, PaymentMethodStrategy } from './paymentMethod'

/** Upper bound of gateway fallbacks, so a faulty API cannot loop forever. */
const MAX_GATEWAY_FALLBACKS = 3

/** A request ready to be (re)sent with a fixed key. */
interface Attempt {
  send(signal?: AbortSignal): Promise<Pedido>
}

/** Where the payment goes: a new order, or one that already waits. */
export type CheckoutTarget =
  | { kind: 'new'; protocolo: string; opcao: OpcaoPagamento }
  | { kind: 'existing'; order: Pedido }

export interface CheckoutFlowInit {
  api: Pick<ApiClient, 'criarPedido' | 'pagarPedido'>
  /** Strategy of each method; the draft chooses which one is used. */
  strategies: Readonly<Record<FormaPagamento, PaymentMethodStrategy>>
  target: CheckoutTarget
  /** Injectable for deterministic keys. */
  newKey?: () => string
}

/**
 * Whether the failure left the outcome unknown, so a resend is safe: no
 * response at all, or a 502/504 (the charge may have been placed anyway).
 */
export function isUnknownOutcome(error: unknown): boolean {
  return (
    isApiError(error) &&
    (error.kind === API_ERROR_KIND.NETWORK ||
      error.kind === API_ERROR_KIND.UPSTREAM)
  )
}

/** Whether the order awaits a new charge on another card gateway. */
function needsNextGateway(pedido: Pedido): boolean {
  return (
    pedido.status === PEDIDO_STATUS.AGUARDANDO_PAGAMENTO &&
    typeof pedido.proximo_gateway === 'string' &&
    pedido.proximo_gateway !== ''
  )
}

export class CheckoutFlow {
  private readonly init: CheckoutFlowInit
  private readonly newKey: () => string
  /** Attempt waiting for a resend after an unknown outcome. */
  private pendingAttempt: Attempt | null = null
  /** Order that waits for a new charge, when the flow stopped before it. */
  private awaitingOrder: Pedido | null
  /** What the customer filled in; kept only while a resend may need it. */
  private draft: PaymentDraft | null = null

  constructor(init: CheckoutFlowInit) {
    this.init = init
    this.newKey = init.newKey ?? generateIdempotencyKey
    this.awaitingOrder =
      init.target.kind === 'existing' ? init.target.order : null
  }

  /** Whether a previous run ended with an unknown outcome. */
  get hasPendingAttempt(): boolean {
    return this.pendingAttempt !== null
  }

  /**
   * Id of the order that still waits for a charge, or null. Retrying must
   * reuse it: a new order would clash with the debts it holds.
   */
  get awaitingOrderId(): string | null {
    return this.awaitingOrder?.pedido_id ?? null
  }

  /**
   * Runs the flow and resolves with the final order of this payment (it may
   * be `RECUSADO`). A pending attempt is resent as it is; otherwise a new
   * attempt is built from `draft`.
   */
  async run(draft: PaymentDraft, signal?: AbortSignal): Promise<Pedido> {
    this.draft = draft
    try {
      const first =
        this.pendingAttempt ?? (await this.nextAttempt(draft, signal))
      return await this.complete(first, signal)
    } finally {
      this.releaseDraft()
    }
  }

  /** Resends the pending attempt with the same key and body. */
  async resend(signal?: AbortSignal): Promise<Pedido> {
    const attempt = this.pendingAttempt
    if (attempt === null) {
      throw new Error('There is no pending attempt to resend.')
    }
    try {
      return await this.complete(attempt, signal)
    } finally {
      this.releaseDraft()
    }
  }

  /** Drops the pending attempt (the customer changed something). */
  discardAttempt(): void {
    this.pendingAttempt = null
    this.draft = null
  }

  /** Sends an attempt and follows the gateway fallbacks the API asks for. */
  private async complete(
    first: Attempt,
    signal: AbortSignal | undefined,
  ): Promise<Pedido> {
    let pedido = await this.settle(first, signal)

    for (let fallbacks = 0; ; fallbacks += 1) {
      this.awaitingOrder = needsNextGateway(pedido) ? pedido : null
      if (this.awaitingOrder === null || fallbacks >= MAX_GATEWAY_FALLBACKS) {
        return pedido
      }
      const next = await this.payOrderAttempt(this.awaitingOrder, signal)
      pedido = await this.settle(next, signal)
    }
  }

  /** Sends an attempt; keeps it only when the outcome is unknown. */
  private async settle(
    attempt: Attempt,
    signal: AbortSignal | undefined,
  ): Promise<Pedido> {
    this.pendingAttempt = attempt
    try {
      const pedido = await attempt.send(signal)
      this.pendingAttempt = null
      return pedido
    } catch (error) {
      if (!isUnknownOutcome(error)) {
        this.pendingAttempt = null
      }
      throw error
    }
  }

  /** Card data is not needed once no attempt can be resent. */
  private releaseDraft(): void {
    if (this.pendingAttempt === null) {
      this.draft = null
    }
  }

  private currentDraft(): PaymentDraft {
    if (this.draft === null) {
      throw new Error('The payment draft is no longer available.')
    }
    return this.draft
  }

  /** The first request: pays the waiting order, or creates a new one. */
  private nextAttempt(
    draft: PaymentDraft,
    signal: AbortSignal | undefined,
  ): Promise<Attempt> {
    return this.awaitingOrder !== null
      ? this.payOrderAttempt(this.awaitingOrder, signal)
      : this.createOrderAttempt(draft, signal)
  }

  private async createOrderAttempt(
    draft: PaymentDraft,
    signal: AbortSignal | undefined,
  ): Promise<Attempt> {
    const { api, target } = this.init
    if (target.kind !== 'new') {
      throw new TypeError('Only a new target can create an order.')
    }
    const { protocolo, opcao } = target
    const pagamento = await this.buildPayment(draft, undefined, signal)

    return this.attemptOf((key, sendSignal) =>
      api.criarPedido({ protocolo, opcao, pagamento }, key, {
        signal: sendSignal,
      }),
    )
  }

  private async payOrderAttempt(
    pedido: Pedido,
    signal: AbortSignal | undefined,
  ): Promise<Attempt> {
    const { api } = this.init
    const pagamento = await this.buildPayment(
      this.currentDraft(),
      pedido.proximo_gateway,
      signal,
    )

    return this.attemptOf((key, sendSignal) =>
      api.pagarPedido(pedido.pedido_id, pagamento, key, { signal: sendSignal }),
    )
  }

  private buildPayment(
    draft: PaymentDraft,
    gateway: string | undefined,
    signal: AbortSignal | undefined,
  ): Promise<PagamentoRequest> {
    const strategy = this.init.strategies[draft.forma]
    return strategy.buildPayment(draft, { gateway, signal })
  }

  /** Binds a request to a fresh key, created once per attempt. */
  private attemptOf(
    send: (key: string, signal?: AbortSignal) => Promise<Pedido>,
  ): Attempt {
    const idempotencyKey = this.newKey()
    return { send: (signal) => send(idempotencyKey, signal) }
  }
}
