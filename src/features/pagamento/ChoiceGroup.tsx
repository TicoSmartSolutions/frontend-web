export interface Choice<T extends string> {
  value: T
  label: string
  /** Secondary text, e.g. the price of the option. */
  detail?: string
}

export interface ChoiceGroupProps<T extends string> {
  legend: string
  /** Radio group name; also prefixes the `data-testid` of each choice. */
  name: string
  value: T
  choices: readonly Choice<T>[]
  onChange: (value: T) => void
  disabled?: boolean
}

/** Accessible radio group (fieldset + legend) used for option and method. */
export function ChoiceGroup<T extends string>({
  legend,
  name,
  value,
  choices,
  onChange,
  disabled = false,
}: ChoiceGroupProps<T>) {
  return (
    <fieldset className="choice-group" disabled={disabled}>
      <legend className="choice-group__legend">{legend}</legend>
      {choices.map((choice) => {
        const inputId = `${name}-${choice.value}`
        return (
          <div className="choice-group__item" key={choice.value}>
            <input
              type="radio"
              id={inputId}
              name={name}
              value={choice.value}
              checked={choice.value === value}
              onChange={() => onChange(choice.value)}
              data-testid={inputId}
            />
            <label htmlFor={inputId}>
              <span className="choice-group__label">{choice.label}</span>
              {choice.detail && (
                <span className="choice-group__detail">{choice.detail}</span>
              )}
            </label>
          </div>
        )
      })}
    </fieldset>
  )
}
