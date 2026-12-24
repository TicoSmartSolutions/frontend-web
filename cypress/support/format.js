/** Helpers to compare the texts the app formats. */

/** Non-breaking space the browser puts between `R$` and the amount. */
const NBSP = '\u00a0'

/** Turns `R$ 1.800,00` into the text as rendered (with a non-breaking space). */
export function reais(text) {
  return text.replace('R$ ', `R$${NBSP}`)
}
