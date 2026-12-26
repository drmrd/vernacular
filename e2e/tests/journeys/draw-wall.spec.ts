import { test } from '@playwright/test'
import { drawWall, expectWallCount, gotoEditor, selectors, selectWallTool } from './support'

test.describe('Journey: draw a wall', () => {
  test('draws a wall and shows it on the plan', async ({ page }) => {
    await gotoEditor(page)
    await drawWall(page, { x: 120, y: 200 }, { x: 520, y: 200 })
    await expectWallCount(page, 1)
  })

  test('places no corner for a click with the secondary button', async ({ page }) => {
    await gotoEditor(page)
    await selectWallTool(page)
    const plan = selectors.planCanvas(page)

    await plan.click({ button: 'right', position: { x: 120, y: 200 } })
    await plan.click({ button: 'right', position: { x: 520, y: 200 } })
    await expectWallCount(page, 0)

    // The run starts at the first primary click, so the two primary clicks draw one wall. A corner
    // left behind by a secondary click would give this run a wall more.
    await plan.click({ position: { x: 120, y: 360 } })
    await plan.click({ position: { x: 520, y: 360 } })
    await expectWallCount(page, 1)
  })
})
