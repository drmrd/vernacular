import { test, expect, type Locator, type Page } from '@playwright/test'
import { displayToggle, navButton } from './journeys/close-openings-support'
import { gotoEditor, selectors } from './journeys/support'

// The three-dimensional preview pane must fill its container height. The R3F canvas
// measures its parent, so a parent that collapses to its content height leaves the
// canvas short (the captured ~150px bug). This checks the rendered region height,
// not the canvas backend, so it holds whether the WebGPU canvas or the accessible
// fallback renders inside it; it runs on chromium, matching the local gate.

const MIN_PANE_HEIGHT = 300

// The secondary tier of the toolbar must stay on one row at this size, so the 3D view keeps its
// height (issue #744). The display and view style toggles sit in a panel behind the Display
// button for that reason. A control that wraps starts a lower row, which moves its top edge by a
// whole row; the tolerance only absorbs subpixel rounding.
const LAPTOP_VIEWPORT = { width: 1280, height: 720 }
const SECONDARY_GROUPS = ['Camera presets', 'Scene objects']
const SAME_ROW_TOLERANCE_PX = 2

async function openLaptopThreeDView(page: Page): Promise<void> {
  await page.setViewportSize(LAPTOP_VIEWPORT)
  await gotoEditor(page)
  await selectors.viewModeButton(page, '3D view').click()
  await expect(page.getByRole('button', { name: 'Entrance' })).toBeVisible()
}

async function topOf(locator: Locator): Promise<number> {
  return (await locator.boundingBox())?.y ?? Number.NaN
}

test.describe('Three-dimensional preview pane', () => {
  test('fills its container height in preview mode', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Pane-height regression runs on chromium.')

    await gotoEditor(page)
    await selectors.viewModeButton(page, '3D view').click()

    const region = selectors.threeDRegion(page)
    await expect(region).toBeVisible()

    const box = await region.boundingBox()
    const height = box?.height ?? 0
    expect(height).toBeGreaterThan(MIN_PANE_HEIGHT)
  })

  test('keeps the camera presets, scene objects, and the Display button on one toolbar row at 1280x720', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Toolbar layout regression runs on chromium.')
    await openLaptopThreeDView(page)

    const display = navButton(page, 'Display')
    await expect(display).toBeVisible()
    const rowTop = await topOf(display)
    for (const name of SECONDARY_GROUPS) {
      const firstButton = page.getByRole('group', { name, exact: true }).getByRole('button').first()
      await expect(firstButton).toBeVisible()
      expect(Math.abs((await topOf(firstButton)) - rowTop), name).toBeLessThanOrEqual(
        SAME_ROW_TOLERANCE_PX,
      )
    }
  })

  test('draws the open Display panel where its buttons take a click at 1280x720', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Toolbar layout regression runs on chromium.')
    await openLaptopThreeDView(page)

    const drafting = await displayToggle(page, 'Drafting')
    await expect(drafting).toBeVisible()

    // The toolbar scrolls its own overflow, so a panel drawn inside it could be clipped away and
    // never receive the pointer even though the button is in the DOM and counts as visible.
    const takesPointer = await drafting.evaluate((button) => {
      const box = button.getBoundingClientRect()
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      return hit !== null && button.contains(hit)
    })
    expect(takesPointer).toBe(true)
  })
})
