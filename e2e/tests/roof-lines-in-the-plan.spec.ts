import { test, expect, type Locator } from '@playwright/test'

// The plan canvas is a 2D canvas, which keeps its drawing buffer, so its pixels read straight
// back as a data URL. The spec compares the canvas with itself and keeps no image baseline.
function planPixels(canvas: Locator): Promise<string> {
  return canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL('image/png'))
}

test.describe('Roof lines in the plan', () => {
  test('the Roof lines button takes the roof lines off the plan canvas and puts them back', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )

    // The project is planted through the storage hook, then the production page opens it.
    await page.goto('/?e2e-storage')
    await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
    await page.evaluate(() => window.vernacularE2eStorage!.plantProjectWithRoofAndChimney())
    await page.goto('/')

    const canvas = page.getByLabel('Floor plan')
    await expect(canvas).toBeVisible()
    const roofLines = page.getByRole('button', { name: 'Roof lines' })
    await expect(roofLines).toHaveAttribute('aria-pressed', 'true')
    const withRoofLines = await planPixels(canvas)

    await roofLines.click()
    await expect(roofLines).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(() => planPixels(canvas)).not.toBe(withRoofLines)

    await roofLines.click()
    await expect(roofLines).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => planPixels(canvas)).toBe(withRoofLines)
  })
})
