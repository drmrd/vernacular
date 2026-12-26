import { expect, type Locator, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

import { canvasBox, selectors } from './journeys/support'

// Steps shared by the specs that put an imported furniture model into the live 3D preview.

// The committed untextured cube GLB, imported as a user asset so that a piece resolves to a real
// model. The bundled starter pack ships a placeholder stub for its example chair, so it can never
// parse into a mesh; a user import is the path that resolves to real GLB bytes.
export const CUBE_FIXTURE = fileURLToPath(new URL('../fixtures/cube.glb', import.meta.url))

// The overall budget for the asynchronous library write to list and for the model to load and
// swap in; generous because both cross an async boundary (the user-source write, then the load).
export const MODEL_TIMEOUT_MS = 15_000

const HALF = 0.5

// Opens the furniture library and imports the cube GLB. The panel re-lists the
// library after a successful import, so the stored "cube" item appears in place.
export async function importCubeFurniture(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Library', exact: true }).click()

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Import a 3D model' }).click()
  await (await chooser).setFiles(CUBE_FIXTURE)

  const cube = page.getByRole('button', { name: 'cube' })
  await expect(cube).toBeVisible({ timeout: MODEL_TIMEOUT_MS })
  return cube
}

// Picking the item arms it and switches to the place-furniture tool; a canvas click drops a
// piece centered on the cursor, the same placement the furniture journey exercises.
export async function placeInPlanCenter(page: Page, item: Locator): Promise<void> {
  await item.click()
  const box = await canvasBox(page)
  const position = { x: box.width * HALF, y: box.height * HALF }
  await selectors.planCanvas(page).click({ position })
}

// Whether a piece shows its real mesh and not its box. The flag-gated signal (`?e2e`) sets
// data-model-loaded-<id>=true once a piece has swapped, so the page needs that query.
export function showsLoadedModel(page: Page): Promise<boolean> {
  return page
    .locator('[data-testid="furniture-model-signals"]')
    .evaluate((element) =>
      element
        .getAttributeNames()
        .some(
          (name) => name.startsWith('data-model-loaded-') && element.getAttribute(name) === 'true',
        ),
    )
}

// Waits on the committed swap rather than on the network.
export async function waitForLoadedModel(page: Page): Promise<void> {
  await expect(async () => {
    expect(await showsLoadedModel(page)).toBe(true)
  }).toPass({ timeout: MODEL_TIMEOUT_MS })
}
