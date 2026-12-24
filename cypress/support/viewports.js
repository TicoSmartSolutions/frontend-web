/** Viewports used by the specs (Cypress presets) and the layout check for them. */

export const VIEWPORT_CELULAR = 'iphone-x'

/** Asserts that the page does not scroll sideways. */
export function semRolagemHorizontal() {
  cy.document().then(({ documentElement }) => {
    expect(documentElement.scrollWidth).to.be.at.most(
      documentElement.clientWidth,
    )
  })
}
