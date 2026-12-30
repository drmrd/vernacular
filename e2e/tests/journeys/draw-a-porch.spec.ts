import { test, expect, type Locator, type Page } from '@playwright/test'
import { armTool, boxOf, CLOSED_ROOM, drawClosedRoom, gotoEditor, selectors } from './support'
import { allFlights } from './porch-steps-support'

// A person draws a porch against the front wall of a drawn room with two presses, adds a flight of
// steps to it by clicking an open side, and reshapes the porch with a handle, each in one undo
// step. Then a second porch comes from the keyboard, and the handles of the selected porch answer
// the arrow keys with the new size.

// A press lands this far outside the wall's center line, which puts it on the outer face, so the
// first corner snaps to the face and the porch stands against the wall.
const OUTER_FACE_PX = 4
// The porch reaches this far out from the wall, and starts this far in from the room's corners.
const PORCH_DEPTH_PX = 70
const PORCH_INSET_PX = 60
// Whole candidate steps; the candidate starts at the plan origin and the plan is empty there.
const ARROW_STEPS_PER_SIDE = 20
// A press on a side lands this far from the handle that stands in the middle of it.
const SIDE_OFFSET_PX = 12
// The handle is dragged this far further out, in pixels.
const DRAG_PX = 40
const DRAG_STEPS = 6

const porchNamed = (page: Page, name: string) => page.getByRole('option', { name })
const handleOf = (page: Page, side: string) =>
  page.getByRole('button', { name: `${side} of Porch 1`, exact: true })

async function pressTimes(page: Page, key: string, times: number): Promise<void> {
  for (let count = 0; count < times; count += 1) await page.keyboard.press(key)
}

// The clicked button keeps focus, and Enter on a focused button presses the button.
async function clickAndLeaveFocusOffTheButton(button: Locator, page: Page): Promise<void> {
  await button.click()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}

async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await boxOf(locator)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('draws a porch against a wall, adds steps, and reshapes it with a handle', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await drawClosedRoom(page)
  await armTool(page, 'Porch')
  await expect(porchNamed(page, 'Porch 1')).toHaveCount(0)

  const canvas = selectors.planCanvas(page)
  const { left, right, bottom } = CLOSED_ROOM
  await canvas.click({ position: { x: left + PORCH_INSET_PX, y: bottom + OUTER_FACE_PX } })
  await canvas.click({
    position: { x: right - PORCH_INSET_PX, y: bottom + OUTER_FACE_PX + PORCH_DEPTH_PX },
  })
  await expect(selectors.liveRegion(page)).toHaveText('Porch placed')
  await expect(porchNamed(page, 'Porch 1')).toHaveAttribute('aria-selected', 'true')

  await clickAndLeaveFocusOffTheButton(selectors.undoButton(page), page)
  await expect(porchNamed(page, 'Porch 1')).toHaveCount(0)
  await selectors.redoButton(page).click()
  await expect(porchNamed(page, 'Porch 1')).toBeVisible()

  // The undo took the porch out of the selection, and the redo does not select it again.
  await selectors.selectTool(page).click()
  await expect(porchNamed(page, 'Porch 1')).toHaveAttribute('aria-selected', 'false')
  await porchNamed(page, 'Porch 1').focus()
  await page.keyboard.press('Enter')
  await expect(porchNamed(page, 'Porch 1')).toHaveAttribute('aria-selected', 'true')

  // The porch comes with no steps; a flight goes where the person puts it, on an open side.
  await expect(allFlights(page)).toHaveCount(0)
  const eastSide = await centerOf(handleOf(page, 'East edge'))
  await page.getByRole('button', { name: 'Add steps' }).click()
  await page.mouse.click(eastSide.x, eastSide.y + SIDE_OFFSET_PX)
  await expect(selectors.liveRegion(page)).toHaveText('Steps added')
  await expect(page.getByRole('group', { name: 'East steps', exact: true })).toBeVisible()
  await expect(allFlights(page)).toHaveCount(1)

  // One drag of the east handle is one undo step.
  const east = handleOf(page, 'East edge')
  const before = await centerOf(east)
  await page.mouse.move(before.x, before.y)
  await page.mouse.down()
  await page.mouse.move(before.x + DRAG_PX, before.y, { steps: DRAG_STEPS })
  await page.mouse.up()
  await expect.poll(async () => (await centerOf(east)).x).toBeGreaterThan(before.x + DRAG_PX / 2)
  await clickAndLeaveFocusOffTheButton(selectors.undoButton(page), page)
  await expect.poll(async () => (await centerOf(east)).x).toBeCloseTo(before.x, 0)

  // A second porch from the keyboard, with the corners that the roof journey gives its roof.
  await armTool(page, 'Porch')
  await pressTimes(page, 'ArrowRight', ARROW_STEPS_PER_SIDE)
  await pressTimes(page, 'ArrowUp', ARROW_STEPS_PER_SIDE)
  await page.keyboard.press('Enter')
  await pressTimes(page, 'ArrowRight', ARROW_STEPS_PER_SIDE)
  await pressTimes(page, 'ArrowUp', ARROW_STEPS_PER_SIDE)
  await page.keyboard.press('Enter')
  await expect(selectors.liveRegion(page)).toHaveText('Porch placed')
  await expect(porchNamed(page, 'Porch 2')).toHaveAttribute('aria-selected', 'true')

  // The handles of the selected porch answer the arrow keys with its new size.
  await selectors.selectTool(page).click()
  await porchNamed(page, 'Porch 2').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Southwest corner of Porch 2' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(selectors.liveRegion(page)).toHaveText('Porch 6\'2 3/4" by 6\'6 3/4"')
  await page.keyboard.press('ArrowLeft')
  await expect(selectors.liveRegion(page)).toHaveText('Porch 6\'6 3/4" by 6\'6 3/4"')
})

// A press that the rules refuse leaves the porch as it was, so the one sign of it is the notice. The
// notice has to be in view wherever the person has scrolled the inspector, or the press looks as if
// it did nothing.
const WINDOW = { width: 1400, height: 900 }
const ONLY_EAVE_REASON = 'A roof needs at least one eave edge'

test.describe('A refused roof press in the porch inspector', () => {
  test.use({ viewport: WINDOW })

  async function refuseGableOnTheSouthEdge(page: Page, beforeThePress: () => Promise<void>) {
    await gotoEditor(page)
    await drawClosedRoom(page)
    await armTool(page, 'Porch')
    const canvas = selectors.planCanvas(page)
    const { left, right, bottom } = CLOSED_ROOM
    await canvas.click({ position: { x: left + PORCH_INSET_PX, y: bottom + OUTER_FACE_PX } })
    await canvas.click({
      position: { x: right - PORCH_INSET_PX, y: bottom + OUTER_FACE_PX + PORCH_DEPTH_PX },
    })
    await expect(porchNamed(page, 'Porch 1')).toHaveAttribute('aria-selected', 'true')
    const form = page.getByRole('group', { name: 'Roof form' })
    await form.getByRole('button', { name: 'Shed' }).click()
    await expect(form.getByRole('button', { name: 'Shed' })).toHaveAttribute('aria-pressed', 'true')
    await beforeThePress()
    await page
      .getByRole('group', { name: 'South edge' })
      .getByRole('button', { name: 'Gable' })
      .click()
    await expect(page.getByRole('alert').filter({ hasText: ONLY_EAVE_REASON })).toBeVisible()
  }

  function southRowInTheMiddleOfThePanel(page: Page): () => Promise<void> {
    return () =>
      page
        .getByRole('group', { name: 'South edge' })
        .evaluate((row) => row.scrollIntoView({ block: 'center' }))
  }

  test.beforeEach(({ browserName }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )
  })

  test('is in view when the pressed row is in the middle of the panel', async ({ page }) => {
    await refuseGableOnTheSouthEdge(page, southRowInTheMiddleOfThePanel(page))

    await expect(page.getByRole('alert').filter({ hasText: ONLY_EAVE_REASON })).toBeInViewport({
      ratio: 1,
    })
  })

  test('is in view when the panel is scrolled to its top', async ({ page }) => {
    await refuseGableOnTheSouthEdge(page, async () => undefined)
    await page.getByRole('group', { name: 'South edge' }).evaluate((row) => {
      for (let parent = row.parentElement; parent; parent = parent.parentElement) {
        if (parent.scrollTop > 0) parent.scrollTop = 0
      }
    })

    await expect(page.getByRole('alert').filter({ hasText: ONLY_EAVE_REASON })).toBeInViewport({
      ratio: 1,
    })
  })
})
