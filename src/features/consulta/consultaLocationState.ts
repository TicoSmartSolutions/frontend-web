/**
 * Router state handed from the query submission to the tracking page.
 *
 * A failed query (`ERRO`) only answers with its protocol, so the page needs
 * the plate it was started for to begin a new query. The state lives in the
 * browser history entry (memory of the session), never in the URL or in a
 * persistent storage.
 */

import { isValidPlate } from './plate'

export interface ConsultaLocationState {
  /** Normalized plate the query was started for. */
  placa: string
}

/** Builds the state to pass to `navigate` together with the page URL. */
export function consultaLocationState(placa: string): ConsultaLocationState {
  return { placa }
}

/** Reads the plate from an untrusted location state; null when absent or invalid. */
export function plateFromLocationState(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('placa' in state)) {
    return null
  }
  const { placa } = state
  return typeof placa === 'string' && isValidPlate(placa) ? placa : null
}
