/** Generator of the `Idempotency-Key` sent on every payment attempt. */

const UUID_BYTES = 16
const VERSION_BYTE_INDEX = 6
const VARIANT_BYTE_INDEX = 8
/** Keeps the high nibble fixed: version 4 / RFC 4122 variant. */
const LOW_NIBBLE_MASK = 0x0f
const SIX_BIT_MASK = 0x3f
const VERSION_4 = 0x40
const VARIANT_RFC_4122 = 0x80

function toHex(byte: number): string {
  return byte.toString(16).padStart(2, '0')
}

/** UUIDv4 for browsers without `randomUUID` (non-secure contexts). */
function uuidFromRandomValues(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(UUID_BYTES))
  bytes[VERSION_BYTE_INDEX] = (bytes[VERSION_BYTE_INDEX]! & LOW_NIBBLE_MASK) | VERSION_4
  bytes[VARIANT_BYTE_INDEX] = (bytes[VARIANT_BYTE_INDEX]! & SIX_BIT_MASK) | VARIANT_RFC_4122

  const hex = Array.from(bytes, toHex).join('')
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-')
}

/** Returns a new random UUIDv4. */
export function generateIdempotencyKey(): string {
  return typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : uuidFromRandomValues()
}
