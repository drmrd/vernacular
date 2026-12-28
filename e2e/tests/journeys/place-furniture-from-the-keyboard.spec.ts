import { test, expect, type Locator } from '@playwright/test'
import { gotoEditor, selectors } from './support'

// The pressed item of the library belongs to the furniture tool: the arrow keys move the marker on
// the plan, R turns the piece, and Enter places it. An arrow key on a button scrolls the panel
// around it in a browser and does nothing in jsdom, so the scroll places are checked here.

// So low that the library does not fit, and an arrow key that is left to the browser scrolls.
const LOW_WINDOW = { width: 1280, height: 420 }
const ARROW_PRESSES = 3

// How far the element and each element around it is scrolled, and whether any of them can scroll
// further down.
async function scrollPlaces(target: Locator): Promise<{ places: number[]; canScroll: boolean }> {
  return target.evaluate((element) => {
    const places: number[] = []
    let canScroll = false
    for (let box: Element | null = element; box !== null; box = box.parentElement) {
      places.push(box.scrollTop)
      const scrolls = ['auto', 'scroll'].includes(getComputedStyle(box).overflowY)
      canScroll ||= scrolls && box.scrollTop + box.clientHeight < box.scrollHeight
    }
    return { places, canScroll }
  })
}

test('places, turns, and places again a library item from the keyboard', async ({ page }) => {
  await page.setViewportSize(LOW_WINDOW)
  await gotoEditor(page)
  const live = selectors.liveRegion(page)
  const pieces = page.getByRole('option', { name: /Example chair/ })
  await page.getByRole('button', { name: 'Library', exact: true }).focus()
  await page.keyboard.press('Enter')
  const chair = page.getByRole('button', { name: 'Example chair' })
  await chair.focus()
  await page.keyboard.press('Enter')
  await expect(chair).toHaveAttribute('aria-pressed', 'true')
  await expect(pieces).toHaveCount(0)

  const before = await scrollPlaces(chair)
  expect(before.canScroll, 'a box around the chair can scroll').toBe(true)
  for (let press = 0; press < ARROW_PRESSES; press += 1) {
    await page.keyboard.press('ArrowDown')
  }
  await expect(live).toHaveText('Candidate at 0, -300')
  await page.keyboard.press('Enter')
  await expect(pieces).toHaveCount(1)
  const angle = page.getByLabel('Angle')
  await expect(angle).toHaveValue('0')

  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('r')
  await page.keyboard.press('Enter')
  await expect(pieces).toHaveCount(2)
  await expect(angle).not.toHaveValue('0')

  await expect(chair).toBeFocused()
  expect((await scrollPlaces(chair)).places).toEqual(before.places)
})
