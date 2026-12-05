import { test, expect } from '@playwright/test'
import { gotoEditor, selectors } from './journeys/support'

// The three-dimensional preview pane must fill its container height. The R3F canvas
// measures its parent, so a parent that collapses to its content height leaves the
// canvas short (the captured ~150px bug). This checks the rendered region height,
// not the canvas backend, so it holds whether the WebGPU canvas or the accessible
// fallback renders inside it; it runs on chromium, matching the local gate.

const MIN_PANE_HEIGHT = 300

// The secondary toolbar groups must share one row at this size, so the 3D view keeps its
// height (issue #744). A group that wraps starts a lower row, which moves its top edge.
const LAPTOP_VIEWPORT = { width: 1280, height: 720 }
const SECONDARY_GROUPS = ['Camera presets', 'Scene objects', 'Display options']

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

  test('keeps the camera presets, scene objects, and display options on one toolbar row at 1280x720', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Toolbar layout regression runs on chromium.')
    await page.setViewportSize(LAPTOP_VIEWPORT)

    await gotoEditor(page)
    await selectors.viewModeButton(page, '3D view').click()
    await expect(page.getByRole('button', { name: 'Entrance' })).toBeVisible()

    const tops: number[] = []
    for (const name of SECONDARY_GROUPS) {
      const group = page.getByRole('group', { name, exact: true })
      await expect(group).toBeVisible()
      tops.push((await group.boundingBox())?.y ?? Number.NaN)
    }

    expect(tops).toEqual([tops[0], tops[0], tops[0]])
  })
})
