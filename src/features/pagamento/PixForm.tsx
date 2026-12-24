import type { FormEvent } from 'react'
import { formatCurrency } from './format'
import type { PaymentFormProps } from './paymentMethod'

/** PIX form: shows the discounted total and starts the payment. */
export function PixForm({ opcao, isSubmitting, onSubmit }: PaymentFormProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    void onSubmit({ forma: 'PIX' })
  }

  return (
    <form onSubmit={handleSubmit} data-testid="form-pix" noValidate>
      <p>
        Total no PIX, com desconto:{' '}
        <strong data-testid="pix-total">
          {formatCurrency(opcao.pix.total_com_desconto)}
        </strong>
      </p>
      <p className="pagamento__hint">
        Depois de confirmar, mostramos o código do PIX copia e cola e o prazo
        para pagar.
      </p>
      <button
        type="submit"
        className="button"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        data-testid="pay-submit"
      >
        {isSubmitting ? 'Gerando PIX…' : 'Gerar PIX'}
      </button>
    </form>
  )
}
