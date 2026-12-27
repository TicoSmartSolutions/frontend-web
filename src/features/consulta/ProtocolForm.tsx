import { useId, useState } from 'react'
import type { ChangeEvent, SyntheticEvent } from 'react'
import { normalizeProtocol, validateProtocolInput } from './protocol'
import './consulta.css'

export interface ProtocolFormProps {
  /** Called with the normalized protocol once the input is valid. */
  onSubmit: (protocolo: string) => void
}

/** Protocol form: validates on submit and shows the message next to the field. */
export function ProtocolForm({ onSubmit }: ProtocolFormProps) {
  const inputId = useId()
  const errorId = `${inputId}-error`
  const [value, setValue] = useState<string>('')
  const [validationError, setValidationError] = useState<string | null>(null)

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    setValue(event.target.value)
    setValidationError(null)
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault()
    const message = validateProtocolInput(value)
    setValidationError(message)
    if (message === null) {
      onSubmit(normalizeProtocol(value))
    }
  }

  return (
    <form
      className="protocol-form"
      onSubmit={handleSubmit}
      noValidate
      data-testid="protocol-form"
    >
      <label className="protocol-form__label" htmlFor={inputId}>
        Já tem um protocolo?
      </label>
      <input
        id={inputId}
        className="protocol-form__input"
        type="text"
        name="protocolo"
        value={value}
        onChange={handleChange}
        placeholder="Código recebido na consulta"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        aria-invalid={validationError !== null}
        aria-describedby={validationError ? errorId : undefined}
        data-testid="protocol-input"
      />
      {validationError && (
        <p
          id={errorId}
          className="protocol-form__error"
          role="alert"
          data-testid="protocol-error"
        >
          {validationError}
        </p>
      )}
      <button
        type="submit"
        className="button protocol-form__submit"
        data-testid="protocol-submit"
      >
        Ver consulta
      </button>
    </form>
  )
}
