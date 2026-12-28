import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { drawWall, expectWallCount, gotoEditor } from './journeys/support'

test.describe('Home page accessibility', () => {
  test('has no axe-core violations when the shell shows', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Vernacular' })).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
  })

  test('has no axe-core violations in the group of the plan elements', async ({ page }) => {
    await gotoEditor(page)
    await drawWall(page, { x: 120, y: 200 }, { x: 520, y: 200 })
    await expectWallCount(page, 1)
    const group = page.getByRole('group', { name: 'Plan elements' })
    await expect(group.getByRole('option')).toHaveCount(1)

    const results = await new AxeBuilder({ page }).include('.plan-overlay').analyze()

    expect(results.violations).toEqual([])
  })

  test('lets a keyboard user focus a plan entity proxy and select it', async ({ page }) => {
    await gotoEditor(page)
    const canvas = page.getByLabel('Floor plan')

    // Draw a wall so the overlay exposes a selectable entity.
    await page.getByRole('radio', { name: 'Wall', exact: true }).click()
    await canvas.click({ position: { x: 120, y: 200 } })
    await canvas.click({ position: { x: 520, y: 200 } })
    // Finish the run with Enter so the buffered wall commits.
    await page.keyboard.press('Enter')
    await expect(page.getByRole('option', { name: /^Wall \d+,/ })).toHaveCount(1)

    // The wall is reachable as a keyboard-focusable option whose accessible name is
    // the unit-aware label: "Wall N, <length>" formatted in the project's units.
    const proxy = page.getByRole('option', { name: /^Wall \d+,/ })
    await expect(proxy).toHaveAttribute('aria-label', /^Wall \d+, .*\d/)
    await expect(proxy).toHaveAttribute('tabindex', '0')

    // A keyboard user focuses the proxy and selects it with Enter.
    await proxy.focus()
    await expect(proxy).toBeFocused()
    await page.keyboard.press('Enter')

    // Selection is reflected on the proxy and drives the inspector.
    await expect(proxy).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('textbox', { name: /thickness/i })).toBeVisible()
  })
})
