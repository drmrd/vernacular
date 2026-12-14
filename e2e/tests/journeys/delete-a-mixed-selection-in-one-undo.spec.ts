import { test, expect, type Page } from '@playwright/test'
import { marquee } from './marquee'
import { canvasBox, selectors } from './support'

// A crossing marquee over the whole planted house selects its walls, its roof, and its chimney
// stack together. One Delete removes all of them, and one undo brings all of them back.

const MARQUEE_MARGIN_RATIO = 0.02

async function openPlantedProject(page: Page): Promise<void> {
  await page.goto('/?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  await page.evaluate(() => window.vernacularE2eStorage!.plantProjectWithRoofAndChimney())
  await page.goto('/')
  await expect(selectors.planCanvas(page)).toBeVisible()
}

test.describe('Deleting a mixed selection', () => {
  test('one Delete removes walls, roof, and chimney together, and one undo brings them back', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )

    await openPlantedProject(page)
    const stack = page.getByRole('option', { name: 'Chimney 1' })
    const roof = page.getByRole('option', { name: 'Roof 1' })
    const walls = selectors.wallProxies(page)
    await expect(stack).toBeAttached()
    await expect(roof).toBeAttached()
    const wallCount = await walls.count()
    expect(wallCount).toBeGreaterThan(0)

    // A right-to-left drag across the whole plan crosses everything that the house holds.
    const box = await canvasBox(page)
    await marquee(page, {
      modifiers: ['Shift'],
      from: {
        x: box.width * (1 - MARQUEE_MARGIN_RATIO),
        y: box.height * (1 - MARQUEE_MARGIN_RATIO),
      },
      to: { x: box.width * MARQUEE_MARGIN_RATIO, y: box.height * MARQUEE_MARGIN_RATIO },
    })
    await expect(stack).toHaveAttribute('aria-selected', 'true')
    await expect(roof).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('option', { name: /^Wall \d+,/, selected: true })).not.toHaveCount(
      0,
    )

    await page.keyboard.press('Delete')
    await expect(walls).toHaveCount(0)
    await expect(stack).toHaveCount(0)
    await expect(roof).toHaveCount(0)

    await page.keyboard.press('ControlOrMeta+z')
    await expect(stack).toBeAttached()
    await expect(roof).toBeAttached()
    await expect(walls).toHaveCount(wallCount)
  })
})
