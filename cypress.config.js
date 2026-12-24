import { defineConfig } from 'cypress'
import { loadEnv } from 'vite'
import { E2E_BASE_URL, E2E_MODE } from './cypress/e2e-server.js'

/** Environment loaded from `.env.e2e`, the same one the app is built with. */
const appEnv = loadEnv(E2E_MODE, process.cwd(), 'VITE_')

export default defineConfig({
  e2e: {
    baseUrl: E2E_BASE_URL,
    specPattern: 'cypress/e2e/**/*.cy.js',
    supportFile: 'cypress/support/e2e.js',
    video: false,
    screenshotOnRunFailure: true,
    retries: { runMode: 0, openMode: 0 },
    // The screens poll every 2 s, so a polled result may need a few seconds.
    defaultCommandTimeout: 6000,
    setupNodeEvents(_on, config) {
      config.expose = {
        ...config.expose,
        API_URL: appEnv.VITE_API_URL,
        GATEWAY_SDK_URL: appEnv.VITE_GATEWAY_SDK_URL,
      }
      return config
    },
  },
})
