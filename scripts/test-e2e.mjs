/**
 * Runs the Cypress specs headless against a Vite dev server of its own.
 *
 * Usage: `npm run test:e2e [-- <cypress run options>]`, for example
 * `npm run test:e2e -- --spec cypress/e2e/consulta.cy.js`.
 *
 * start-server-and-test would take the extra options as more services, so
 * they are appended here to the `cypress run` command instead.
 */

import { spawnSync } from 'node:child_process'
import { E2E_BASE_URL, E2E_SERVER_COMMAND } from '../cypress/e2e-server.js'

const cypressArgs = process.argv.slice(2).map((arg) => JSON.stringify(arg))
const testCommand = ['cypress run', ...cypressArgs].join(' ')

const { status } = spawnSync(
  'npx',
  [
    '--no-install',
    'start-server-and-test',
    E2E_SERVER_COMMAND,
    E2E_BASE_URL,
    testCommand,
  ],
  { stdio: 'inherit' },
)

process.exit(status ?? 1)
