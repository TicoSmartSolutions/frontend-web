/** Plate normalization and validation (RN-1): `AAA9999` or `AAA9A99`. */

/** Old format: three letters followed by four digits. */
const LEGACY_PLATE_PATTERN = /^[A-Z]{3}[0-9]{4}$/

/** Mercosul format: three letters, a digit, a letter and two digits. */
const MERCOSUL_PLATE_PATTERN = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/

/** Separators users commonly type: hyphens and any whitespace. */
const SEPARATORS_PATTERN = /[\s-]/g

export const PLATE_ERROR_MESSAGES = {
  REQUIRED: 'Informe a placa do veículo.',
  INVALID: 'Placa inválida. Use o formato ABC1234 ou ABC1D23.',
} as const

/** Uppercases the plate and removes hyphens and spaces. */
export function normalizePlate(value: string): string {
  return value.replace(SEPARATORS_PATTERN, '').toUpperCase()
}

/** Whether an already normalized plate matches one of the accepted formats. */
export function isValidPlate(normalizedPlate: string): boolean {
  return (
    LEGACY_PLATE_PATTERN.test(normalizedPlate) ||
    MERCOSUL_PLATE_PATTERN.test(normalizedPlate)
  )
}

/** Returns the PT-BR validation message for a raw input, or null if valid. */
export function validatePlateInput(rawValue: string): string | null {
  const normalized = normalizePlate(rawValue)
  if (normalized === '') {
    return PLATE_ERROR_MESSAGES.REQUIRED
  }
  return isValidPlate(normalized) ? null : PLATE_ERROR_MESSAGES.INVALID
}
