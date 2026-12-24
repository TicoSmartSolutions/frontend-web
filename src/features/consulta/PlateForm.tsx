import { useId, useState } from 'react'
import type { ChangeEvent, SyntheticEvent } from 'react'
import { normalizePlate, validatePlateInput } from './plate'
import './consulta.css'

/** Longest accepted raw input: 7 characters plus an optional hyphen. */
const PLATE_INPUT_MAX_LENGTH = 8

export interface PlateFormProps {
  /** Called with the normalized plate once the input is valid. */
  onSubmit: (placa: string) => void
  disabled?: boolean
}

/** Plate form: validates on submit and shows the message next to the field. */
export function PlateForm({ onSubmit, disabled = false }: PlateFormProps) {
  const inputId = useId()
  const errorId = `${inputId}-error`
  const [value, setValue] = useState<string>('')
  const [validationError, setValidationError] = useState<string | null>(null)

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    setValue(event.target.value.toUpperCase())
    setValidationError(null)
  }

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>): void {
    event.preventDefault()
    const message = validatePlateInput(value)
    setValidationError(message)
    if (message === null) {
      onSubmit(normalizePlate(value))
    }
  }

  return (
    <form
      className="plate-form"
      onSubmit={handleSubmit}
      noValidate
      data-testid="plate-form"
    >
      <label className="plate-form__label" htmlFor={inputId}>
        Placa do veículo
      </label>
      <input
        id={inputId}
        className="plate-form__input"
        type="text"
        name="placa"
        value={value}
        onChange={handleChange}
        maxLength={PLATE_INPUT_MAX_LENGTH}
        placeholder="ABC1D23"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        aria-invalid={validationError !== null}
        aria-describedby={validationError ? errorId : undefined}
        data-testid="plate-input"
      />
      {validationError && (
        <p
          id={errorId}
          className="plate-form__error"
          role="alert"
          data-testid="plate-error"
        >
          {validationError}
        </p>
      )}
      <button
        type="submit"
        className="button plate-form__submit"
        disabled={disabled}
        data-testid="plate-submit"
      >
        {disabled ? 'Consultando...' : 'Consultar débitos'}
      </button>
    </form>
  )
}
