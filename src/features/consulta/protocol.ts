/** Protocol normalization and validation (RF-4): the protocol is a UUID. */

/** Canonical UUID text: 8-4-4-4-12 hexadecimal digits. */
const PROTOCOL_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export const PROTOCOL_ERROR_MESSAGES = {
  INVALID: 'Protocolo inválido. Confira o código recebido na consulta.',
} as const

/** Removes the surrounding spaces and lowercases the protocol. */
export function normalizeProtocol(value: string): string {
  return value.trim().toLowerCase()
}

/** Whether an already normalized protocol is a well-formed UUID. */
export function isValidProtocol(normalizedProtocol: string): boolean {
  return PROTOCOL_PATTERN.test(normalizedProtocol)
}

/** Returns the PT-BR validation message for a raw input, or null if valid. */
export function validateProtocolInput(rawValue: string): string | null {
  return isValidProtocol(normalizeProtocol(rawValue))
    ? null
    : PROTOCOL_ERROR_MESSAGES.INVALID
}
