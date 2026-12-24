/** Custom commands that drive the UI. */

import { ROUTES } from './routes'

Cypress.Commands.addAll({
  /** Selects an element by its `data-testid`. */
  byTestId: (testId) => cy.get(`[data-testid="${testId}"]`),

  /** Opens the home page and submits the plate exactly as typed. */
  consultarPlaca: (placa) => {
    cy.visit(ROUTES.home)
    cy.byTestId('plate-input').type(placa)
    cy.byTestId('plate-submit').click()
  },
})
