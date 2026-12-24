/** Settings of the dev server the E2E specs run against. */

/** Vite mode that loads `.env.e2e`. */
export const E2E_MODE = 'e2e'

/** Own port of the E2E dev server, away from the 5173 of the Docker stack. */
export const E2E_PORT = 5273

export const E2E_BASE_URL = `http://127.0.0.1:${E2E_PORT}`

/** Starts Vite for the E2E run; it must not fall back to another port. */
export const E2E_SERVER_COMMAND = [
  'vite',
  `--mode ${E2E_MODE}`,
  `--port ${E2E_PORT}`,
  '--strictPort',
].join(' ')
