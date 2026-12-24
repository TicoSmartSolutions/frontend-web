import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { EMPTY_CARD_VALUES, validateCard } from './cardValidation'
import type {
  CardField,
  CardFieldErrors,
  CardFormValues,
} from './cardValidation'
import { formatCurrency } from './format'
import type { PaymentFormProps } from './paymentMethod'

interface TextFieldProps {
  field: CardField
  label: string
  value: string
  error: string | undefined
  autoComplete: string
  inputMode?: 'numeric' | 'text'
  maxLength: number
  onChange: (field: CardField, value: string) => void
}

/** Label + input + inline error, wired for screen readers. */
function TextField({
  field,
  label,
  value,
  error,
  autoComplete,
  inputMode = 'text',
  maxLength,
  onChange,
}: TextFieldProps) {
  const inputId = `card-${field}`
  const errorId = `${inputId}-error`

  return (
    <div className="card-form__field">
      <label htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        name={inputId}
        type="text"
        value={value}
        autoComplete={autoComplete}
        inputMode={inputMode}
        maxLength={maxLength}
        aria-invalid={error !== undefined}
        aria-describedby={error !== undefined ? errorId : undefined}
        onChange={(event: ChangeEvent<HTMLInputElement>) =>
          onChange(field, event.target.value)
        }
        data-testid={inputId}
      />
      {error !== undefined && (
        <p className="card-form__error" id={errorId} data-testid={`${inputId}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

const NUMBER_MAX_LENGTH = 23 // 19 digits plus separators
const HOLDER_MAX_LENGTH = 64
const MONTH_MAX_LENGTH = 2
const YEAR_MAX_LENGTH = 4
const CVV_MAX_LENGTH = 4

/**
 * Card form. Values live in this component's memory only: nothing is stored
 * in the browser, put in the URL or in the router state (RN-22). The number
 * and the CVV are cleared as soon as the payment consumed them.
 */
export function CardForm({
  opcao,
  isSubmitting,
  onSubmit,
  onEdit,
}: PaymentFormProps) {
  const parcelas = opcao.cartao_credito.parcelas
  const [values, setValues] = useState<CardFormValues>(EMPTY_CARD_VALUES)
  const [errors, setErrors] = useState<CardFieldErrors>({})
  const [parcelasChosen, setParcelasChosen] = useState<number | null>(null)

  // The chosen installments may not exist in a newly selected option.
  const parcelaSelecionada =
    parcelas.find((parcela) => parcela.quantidade === parcelasChosen) ??
    parcelas[0]

  const handleChange = (field: CardField, value: string): void => {
    setValues((previous) => ({ ...previous, [field]: value }))
    setErrors((previous) => ({ ...previous, [field]: undefined }))
    onEdit()
  }

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault()
    const { errors: found, card } = validateCard(values)
    setErrors(found)
    if (card === null || parcelaSelecionada === undefined) {
      return
    }

    const consumed = await onSubmit({
      forma: 'CARTAO_CREDITO',
      card,
      parcelas: parcelaSelecionada.quantidade,
    })
    if (consumed) {
      setValues((previous) => ({ ...previous, number: '', cvv: '' }))
    }
  }

  if (parcelaSelecionada === undefined) {
    return (
      <p role="alert" data-testid="card-unavailable">
        O parcelamento no cartão não está disponível para esta opção.
      </p>
    )
  }

  return (
    <form
      className="card-form"
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      data-testid="form-cartao"
    >
      <TextField
        field="number"
        label="Número do cartão"
        value={values.number}
        error={errors.number}
        autoComplete="cc-number"
        inputMode="numeric"
        maxLength={NUMBER_MAX_LENGTH}
        onChange={handleChange}
      />
      <TextField
        field="holderName"
        label="Nome impresso no cartão"
        value={values.holderName}
        error={errors.holderName}
        autoComplete="cc-name"
        maxLength={HOLDER_MAX_LENGTH}
        onChange={handleChange}
      />
      <div className="card-form__row">
        <TextField
          field="expiryMonth"
          label="Mês de validade (MM)"
          value={values.expiryMonth}
          error={errors.expiryMonth}
          autoComplete="cc-exp-month"
          inputMode="numeric"
          maxLength={MONTH_MAX_LENGTH}
          onChange={handleChange}
        />
        <TextField
          field="expiryYear"
          label="Ano de validade (AAAA)"
          value={values.expiryYear}
          error={errors.expiryYear}
          autoComplete="cc-exp-year"
          inputMode="numeric"
          maxLength={YEAR_MAX_LENGTH}
          onChange={handleChange}
        />
        <TextField
          field="cvv"
          label="Código de segurança"
          value={values.cvv}
          error={errors.cvv}
          autoComplete="cc-csc"
          inputMode="numeric"
          maxLength={CVV_MAX_LENGTH}
          onChange={handleChange}
        />
      </div>

      <div className="card-form__field">
        <label htmlFor="card-parcelas">Parcelas</label>
        <select
          id="card-parcelas"
          value={parcelaSelecionada.quantidade}
          onChange={(event) => {
            setParcelasChosen(Number(event.target.value))
            onEdit()
          }}
          data-testid="card-parcelas"
        >
          {parcelas.map((parcela) => (
            <option key={parcela.quantidade} value={parcela.quantidade}>
              {parcela.quantidade}x de {formatCurrency(parcela.valor_parcela)}
            </option>
          ))}
        </select>
      </div>

      <button
        type="submit"
        className="button"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
        data-testid="pay-submit"
      >
        {isSubmitting ? 'Processando…' : 'Pagar com cartão'}
      </button>
    </form>
  )
}
