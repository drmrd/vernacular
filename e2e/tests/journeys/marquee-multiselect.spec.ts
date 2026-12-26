import { test, expect, type Page } from '@playwright/test'
import { canvasBox, drawWall, expectWallCount, selectors, gotoEditor } from './support'
import { marquee } from './marquee'

// Marquee multi-select: the set operation locks from the modifiers held when the
// marquee begins (ADR-0126, amended for issue #605). Shift alone starts a replace
// marquee, Shift with Alt starts an additive one, and Alt alone starts a subtractive
// one; modifiers held at release play no part. A right-to-left drag grabs entities
// it merely crosses (issue #201).
// The selection is observed through the wall accessibility proxies, each of which
// carries aria-selected, so a count of selected "Wall, ..." options is the durable
// signal that the marquee folded into the selection as expected.

function selectedWalls(page: Page) {
  return page.getByRole('option', { name: /^Wall \d+,/, selected: true })
}

test('marquee modifiers replace, add to, and subtract from the selection', async ({ page }) => {
  await gotoEditor(page)
  const box = await canvasBox(page)

  // Two separated vertical walls, each enclosable by its own marquee.
  const xa = box.width * 0.3
  const xb = box.width * 0.6
  const yTop = box.height * 0.3
  const yBottom = box.height * 0.6
  await drawWall(page, { x: xa, y: yTop }, { x: xa, y: yBottom })
  await drawWall(page, { x: xb, y: yTop }, { x: xb, y: yBottom })
  await expectWallCount(page, 2)

  await selectors.selectTool(page).click()

  const aFrom = { x: box.width * 0.2, y: box.height * 0.2 }
  const aTo = { x: box.width * 0.4, y: box.height * 0.7 }
  const bFrom = { x: box.width * 0.5, y: box.height * 0.2 }
  const bTo = { x: box.width * 0.7, y: box.height * 0.7 }

  // A Shift-marquee over wall A selects it.
  await marquee(page, { modifiers: ['Shift'], from: aFrom, to: aTo })
  await expect(selectedWalls(page)).toHaveCount(1)

  // A Shift+Alt marquee over wall B adds it to the selection.
  await marquee(page, { modifiers: ['Shift', 'Alt'], from: bFrom, to: bTo })
  await expect(selectedWalls(page)).toHaveCount(2)

  // A second plain Shift-marquee replaces the pair with just wall B.
  await marquee(page, { modifiers: ['Shift'], from: bFrom, to: bTo })
  await expect(selectedWalls(page)).toHaveCount(1)

  // An Alt-marquee over wall B subtracts it, emptying the selection.
  await marquee(page, { modifiers: ['Alt'], from: bFrom, to: bTo })
  await expect(selectedWalls(page)).toHaveCount(0)
})

test('a right-to-left marquee grabs a wall it only crosses', async ({ page }) => {
  await gotoEditor(page)
  const box = await canvasBox(page)

  // A horizontal wall whose left end sits outside the marquee region.
  const yMid = box.height * 0.5
  await drawWall(page, { x: box.width * 0.3, y: yMid }, { x: box.width * 0.7, y: yMid })
  await expectWallCount(page, 1)

  await selectors.selectTool(page).click()

  // A left-to-right (window) marquee over the right region misses the wall: its left
  // endpoint lies outside, so the wall is not fully contained.
  await marquee(page, {
    modifiers: ['Shift'],
    from: { x: box.width * 0.5, y: box.height * 0.4 },
    to: { x: box.width * 0.85, y: box.height * 0.6 },
  })
  await expect(selectedWalls(page)).toHaveCount(0)

  // The same region dragged right-to-left is a crossing marquee and grabs the wall.
  await marquee(page, {
    modifiers: ['Shift'],
    from: { x: box.width * 0.85, y: box.height * 0.4 },
    to: { x: box.width * 0.5, y: box.height * 0.6 },
  })
  await expect(selectedWalls(page)).toHaveCount(1)
})

test('a Shift-click takes a selected wall out of a group and a second one puts it back', async ({
  page,
}) => {
  await gotoEditor(page)
  const box = await canvasBox(page)
  const firstX = box.width * 0.3
  const secondX = box.width * 0.6
  const top = box.height * 0.3
  const bottom = box.height * 0.6
  await drawWall(page, { x: firstX, y: top }, { x: firstX, y: bottom })
  await drawWall(page, { x: secondX, y: top }, { x: secondX, y: bottom })
  await expectWallCount(page, 2)
  await selectors.selectTool(page).click()
  await marquee(page, {
    modifiers: ['Shift'],
    from: { x: box.width * 0.2, y: box.height * 0.2 },
    to: { x: box.width * 0.7, y: box.height * 0.7 },
  })
  await expect(selectedWalls(page)).toHaveCount(2)

  const second = { x: secondX, y: (top + bottom) / 2 }
  await selectors.planCanvas(page).click({ position: second, modifiers: ['Shift'] })
  await expect(selectedWalls(page)).toHaveCount(1)

  await selectors.planCanvas(page).click({ position: second, modifiers: ['Shift'] })
  await expect(selectedWalls(page)).toHaveCount(2)
})
