import { useState } from 'react'
import type { FocusEvent } from 'react'
import { formatDateTime } from './format'

type CopyState = 'idle' | 'copied' | 'failed'

export interface PixPaymentProps {
  /** PIX copy-and-paste code. */
  code: string
  /** ISO 8601 expiry of the code, when known. */
  expiresAt?: string
  /** True once the order expired: the code must not be paid anymore. */
  expired: boolean
}

function selectAll(event: FocusEvent<HTMLTextAreaElement>): void {
  event.currentTarget.select()
}

/** PIX copy-and-paste code with a copy button and the expiry time. */
export function PixPayment({ code, expiresAt, expired }: PixPaymentProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle')

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code)
      setCopyState('copied')
    } catch {
      // Clipboard API missing (non-secure context) or denied by the browser.
      setCopyState('failed')
    }
  }

  return (
    <section
      className="pix-payment"
      aria-labelledby="pix-payment-title"
      data-testid="pix-payment"
    >
      <h2 id="pix-payment-title">Pague com PIX</h2>

      {expiresAt && (
        <p data-testid="pix-expira-em">
          {expired ? 'O código expirou em ' : 'O código vale até '}
          <time dateTime={expiresAt}>{formatDateTime(expiresAt)}</time>.
        </p>
      )}

      {!expired && (
        <>
          <label htmlFor="pix-code">Código PIX copia e cola</label>
          <textarea
            id="pix-code"
            className="pix-payment__code"
            readOnly
            rows={4}
            value={code}
            onFocus={selectAll}
            data-testid="pix-code"
          />
          <button
            type="button"
            className="button"
            onClick={() => void handleCopy()}
            data-testid="pix-copy"
          >
            Copiar código
          </button>
          <p role="status" data-testid="pix-copy-status">
            {copyState === 'copied' && 'Código copiado.'}
            {copyState === 'failed' &&
              'Não foi possível copiar sozinho. Selecione o código acima e copie.'}
          </p>
        </>
      )}
    </section>
  )
}
