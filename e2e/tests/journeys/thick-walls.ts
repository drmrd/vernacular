import { expect, type Locator, type Page } from '@playwright/test'
import { selectors } from './support'

// Steps shared by the journeys of a house with thick outside walls.

/** The thickness of an outside wall of the old house, in feet, the unit of a new project. */
export const THICK_WALL_FEET = 2
/** The scale that the plan opens with: 0.08 px for a millimeter. */
export const PX_PER_FOOT = 24.384

/** The length field with the given name in the inspector. */
export function inspectorField(page: Page, name: string): Locator {
  return page
    .getByRole('complementary', { name: 'Inspector' })
    .getByRole('textbox', { name, exact: true })
}

/** Selects the wall under the given point of the plan and makes it as thick as an outside wall. */
export async function makeWallThick(page: Page, on: { x: number; y: number }): Promise<void> {
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: on })
  const thickness = inspectorField(page, 'Thickness')
  await thickness.fill(String(THICK_WALL_FEET))
  await thickness.press('Enter')
  await expect(thickness).toHaveValue(String(THICK_WALL_FEET))
}
