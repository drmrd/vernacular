import { test, expect, type Page } from '@playwright/test'
import { drawWall, expectWallCount, gotoEditor, selectors } from './support'

// When the focused element is deleted, the focus moves to its neighbor, and to the plan itself when
// nothing is left. The browser decides whether a focus that a script moves shows its ring, so jsdom
// cannot tell that the user still sees where the focus is.

const WALL_ROWS = [140, 240, 340]

// Reads the outline of the element that has the focus. The page itself has none.
async function expectVisibleFocusRing(page: Page): Promise<void> {
  const ring = await page.evaluate(() => {
    const focused = document.activeElement
    if (focused === null || focused === document.body) return 'the focus is on the page'
    const { outlineStyle, outlineWidth } = getComputedStyle(focused)
    return `${outlineStyle} ${outlineWidth}`
  })
  expect(ring).toBe('solid 2px')
}

test('deletes three walls in a row and undoes, with the focus always in sight', async ({
  page,
}) => {
  await gotoEditor(page)
  for (const y of WALL_ROWS) {
    await drawWall(page, { x: 120, y }, { x: 520, y })
  }
  await expectWallCount(page, WALL_ROWS.length)
  await selectors.selectTool(page).click()
  const live = selectors.liveRegion(page)
  const focusedWall = page.locator('[role="option"]:focus')
  const plan = page.getByRole('group', { name: 'Plan elements' })
  // The Tab matters: a browser shows a ring for a focus that the keyboard moved.
  await plan.focus()
  await page.keyboard.press('Tab')

  for (let left = WALL_ROWS.length - 1; left >= 0; left -= 1) {
    await expect(focusedWall).toHaveAttribute('aria-selected', 'false')
    const [name] = ((await focusedWall.getAttribute('aria-label')) ?? '').split(',')
    await page.keyboard.press('Enter')
    await expect(focusedWall).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Delete')
    await expectWallCount(page, left)
    await expect(live).toHaveText(`Deleted ${name}`)
    await expect(left > 0 ? focusedWall : plan).toBeFocused()
    await expectVisibleFocusRing(page)
  }

  for (let back = 1; back <= WALL_ROWS.length; back += 1) {
    await page.keyboard.press('ControlOrMeta+z')
    await expectWallCount(page, back)
    await expect(plan).toBeFocused()
    await expectVisibleFocusRing(page)
  }
})
