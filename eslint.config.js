import js from '@eslint/js'
import cypress from 'eslint-plugin-cypress'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      'dist',
      'node_modules',
      'cypress/screenshots',
      'cypress/videos',
      'cypress/downloads',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    rules: {
      // Components must go through the apiClient facade (src/api).
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message: 'Use the apiClient from src/api instead of calling fetch.',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'window',
          property: 'fetch',
          message: 'Use the apiClient from src/api instead of calling fetch.',
        },
        {
          object: 'globalThis',
          property: 'fetch',
          message: 'Use the apiClient from src/api instead of calling fetch.',
        },
      ],
    },
  },
  {
    // Only two transports may call fetch: the api-gateway one and the one of
    // the gateway SDK adapters (card data goes straight to the SDK URL).
    files: ['src/api/httpTransport.ts', 'src/gateways/gatewayTransport.ts'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': 'off',
    },
  },
  {
    // E2E specs, fixtures helpers and commands run in the browser with Cypress.
    files: ['cypress/**/*.js'],
    extends: [js.configs.recommended, cypress.configs.recommended],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module' },
  },
  {
    // Cypress config runs in Node.
    files: ['cypress.config.js'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2023, globals: globals.node },
  },
  {
    // Node scripts (E2E runner).
    files: ['scripts/**/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2023, globals: globals.node },
  },
)
