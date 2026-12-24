import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PEDIDO_STATUS, apiClient } from '../../api'
import type { Pedido } from '../../api'
import { paths } from '../../routePaths'
import { CheckoutFlow } from './checkoutFlow'
import type { CheckoutTarget } from './checkoutFlow'
import type { PaymentDraft } from './paymentMethod'
import { PAYMENT_METHODS } from './paymentMethods'

export interface UseCheckoutParams {
  /** What is being paid; `null` while the options are not loaded. */
  target: CheckoutTarget | null
  /**
   * Called with the order when the flow ends, including a refused one.
   * Without it, a refused order is reported in `declined` and any other one
   * opens the order page.
   */
  onCompleted?: (pedido: Pedido) => void
}

export interface UseCheckoutResult {
  /** True while a payment is in progress (buttons must be disabled). */
  isSubmitting: boolean
  /** Last failure (`ApiError` or `TokenizationError`), or null. */
  error: unknown
  /** Order refused by the antifraud or the card issuer, or null. */
  declined: Pedido | null
  /** True when the last attempt failed with an unknown outcome. */
  canResend: boolean
  /**
   * Id of the order that was created but still waits for a charge (e.g. the
   * tokenization on the fallback gateway failed), or null.
   */
  awaitingOrderId: string | null
  /** Starts a payment. Resolves `true` when card fields can be cleared. */
  submit: (draft: PaymentDraft) => Promise<boolean>
  /** Resends the pending attempt with the same key and body. */
  resend: () => Promise<void>
  /** Drops a pending attempt (the customer changed something). */
  discard: () => void
}

interface FlowEntry {
  key: string
  flow: CheckoutFlow
}

/** Identifies what a flow was built for; the payment method may change. */
function contextKeyOf(target: CheckoutTarget): string {
  return target.kind === 'new'
    ? `new|${target.protocolo}|${target.opcao}`
    : `existing|${target.order.pedido_id}`
}

/**
 * Drives the payment: guards against double clicks, keeps the idempotent
 * attempt across unknown outcomes (network error, 502, 504), keeps the order
 * that still waits for a charge and hands the result to the screen.
 */
export function useCheckout(params: UseCheckoutParams): UseCheckoutResult {
  const { target, onCompleted } = params
  const navigate = useNavigate()
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [error, setError] = useState<unknown>(null)
  const [declined, setDeclined] = useState<Pedido | null>(null)
  const [canResend, setCanResend] = useState<boolean>(false)
  const [awaitingOrderId, setAwaitingOrderId] = useState<string | null>(null)

  // Refs, not state: they must change synchronously between two clicks.
  const busyRef = useRef<boolean>(false)
  const flowRef = useRef<FlowEntry | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => controllerRef.current?.abort()
  }, [])

  const complete = useCallback(
    (pedido: Pedido): void => {
      if (onCompleted !== undefined) {
        onCompleted(pedido)
      } else if (pedido.status === PEDIDO_STATUS.RECUSADO) {
        setDeclined(pedido)
      } else {
        navigate(paths.pedido(pedido.pedido_id))
      }
    },
    [navigate, onCompleted],
  )

  const run = useCallback(
    async (
      entry: FlowEntry,
      start: (flow: CheckoutFlow, signal: AbortSignal) => Promise<Pedido>,
    ): Promise<boolean> => {
      const controller = new AbortController()
      controllerRef.current = controller
      setIsSubmitting(true)
      setError(null)
      setDeclined(null)
      setCanResend(false)

      try {
        const pedido = await start(entry.flow, controller.signal)
        flowRef.current = null
        setAwaitingOrderId(null)
        complete(pedido)
        return true
      } catch (caught) {
        if (controller.signal.aborted) {
          return false
        }
        const resendable = entry.flow.hasPendingAttempt
        const waiting = entry.flow.awaitingOrderId
        // Keep the flow while a resend or the order awaiting a charge needs it.
        flowRef.current = resendable || waiting !== null ? entry : null
        setAwaitingOrderId(waiting)
        setCanResend(resendable)
        setError(caught)
        return resendable
      } finally {
        busyRef.current = false
        if (!controller.signal.aborted) {
          setIsSubmitting(false)
        }
      }
    },
    [complete],
  )

  const submit = useCallback(
    async (draft: PaymentDraft): Promise<boolean> => {
      if (busyRef.current || target === null) {
        return false
      }
      busyRef.current = true

      const key = contextKeyOf(target)
      const pending = flowRef.current
      const entry: FlowEntry =
        pending !== null && pending.key === key
          ? pending
          : {
              key,
              flow: new CheckoutFlow({
                api: apiClient,
                strategies: PAYMENT_METHODS,
                target,
              }),
            }
      return run(entry, (flow, signal) => flow.run(draft, signal))
    },
    [target, run],
  )

  const resend = useCallback(async (): Promise<void> => {
    const pending = flowRef.current
    if (busyRef.current || pending === null || !pending.flow.hasPendingAttempt) {
      return
    }
    busyRef.current = true
    await run(pending, (flow, signal) => flow.resend(signal))
  }, [run])

  const discard = useCallback((): void => {
    const pending = flowRef.current
    if (busyRef.current || pending === null) {
      return
    }
    pending.flow.discardAttempt()
    if (pending.flow.awaitingOrderId === null) {
      flowRef.current = null
    }
    setCanResend(false)
    setError(null)
  }, [])

  return {
    isSubmitting,
    error,
    declined,
    canResend,
    awaitingOrderId,
    submit,
    resend,
    discard,
  }
}
