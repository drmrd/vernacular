import { test, expect } from '@playwright/test'
import { canvasPoint, selectors } from './support'

// A roof and a chimney stack are elements like any other: a click on the stack selects it, the
// keyboard reaches the roof, and the Roof lines toggle takes the roof out of reach. The selection
// shows through the accessibility proxies, which carry aria-selected.

// The stack stands at the middle of the plan, a little below the roof's ridge line, once the
// plan has been fitted to the room under its roof.
const STACK_ON_THE_CANVAS = { x: 0.5, y: 0.69 }

test.describe('Selecting a roof and a chimney in the plan', () => {
  test('a click selects the stack, the keyboard selects the roof, and Roof lines off takes the roof away', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )

    await page.goto('/?e2e-storage')
    await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
    await page.evaluate(() => window.vernacularE2eStorage!.plantProjectWithRoofAndChimney())
    await page.goto('/')

    const canvas = selectors.planCanvas(page)
    await expect(canvas).toBeVisible()
    const stack = page.getByRole('option', { name: 'Chimney 1' })
    const roof = page.getByRole('option', { name: 'Roof 1' })
    await expect(stack).toHaveAttribute('aria-selected', 'false')
    await expect(roof).toHaveAttribute('aria-selected', 'false')

    const box = await canvas.boundingBox()
    if (box === null) throw new Error('the plan canvas has no bounding box')
    const point = await canvasPoint(page, {
      x: box.width * STACK_ON_THE_CANVAS.x,
      y: box.height * STACK_ON_THE_CANVAS.y,
    })
    await page.mouse.click(point.x, point.y)
    await expect(stack).toHaveAttribute('aria-selected', 'true')
    await expect(roof).toHaveAttribute('aria-selected', 'false')

    // The proxies keep one tab stop that the arrow, Home, and End keys move; the roof is the last.
    await stack.focus()
    await page.keyboard.press('End')
    await expect(roof).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(roof).toHaveAttribute('aria-selected', 'true')
    await expect(stack).toHaveAttribute('aria-selected', 'false')

    await page.getByRole('button', { name: 'Roof lines' }).click()
    await expect(roof).toHaveCount(0)
    await expect(stack).toBeAttached()
  })
})
