import { test, expect, type Page } from '@playwright/test'
import { armTool, CLOSED_ROOM, drawClosedRoom, gotoEditor, selectors } from './support'

// A person draws one rectangle across a corner of the drawn room. The part that stands inside the
// house is cut away, so one porch wraps the corner. Then the porch gets an arm from the inspector,
// and two undos take the arm and the porch away again.

// The first press is outside the corner, to its upper left; the second is inside the room.
const OUTSIDE_PX = 60
const INSIDE_ACROSS_PX = 120
const INSIDE_DOWN_PX = 90
// The arm stands on the north strip of the porch: it starts above the strip and ends on its edge.
const ARM_LEFT_PX = 40
const ARM_RIGHT_PX = 100
const ARM_HEIGHT_PX = 50
// A right-angle porch has a handle at each corner and on each edge: a rectangle has eight, and the
// L that wraps the corner has twelve.
const L_HANDLE_COUNT = 12

const porchNamed = (page: Page, name: string | RegExp) => page.getByRole('option', { name })

test('draws a porch across the corner of a house and adds an arm to it', async ({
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

  const canvas = selectors.planCanvas(page)
  const { left, top } = CLOSED_ROOM
  await canvas.click({ position: { x: left - OUTSIDE_PX, y: top - OUTSIDE_PX } })
  await canvas.click({ position: { x: left + INSIDE_ACROSS_PX, y: top + INSIDE_DOWN_PX } })
  await expect(selectors.liveRegion(page)).toHaveText('Porch placed')
  await expect(porchNamed(page, 'Porch 1')).toHaveAttribute('aria-selected', 'true')
  await expect(porchNamed(page, /^Porch \d+/)).toHaveCount(1)

  await selectors.viewModeButton(page, '3D view').click()
  await expect(selectors.threeDRegion(page)).toBeVisible()
  await selectors.viewModeButton(page, 'Plan view').click()
  await expect(porchNamed(page, 'Porch 1')).toBeVisible()

  await selectors.selectTool(page).click()
  await expect(page.getByRole('button', { name: / of Porch 1$/ })).toHaveCount(L_HANDLE_COUNT)
  await page.getByRole('button', { name: 'Add arm' }).click()
  const armTop = top - OUTSIDE_PX - ARM_HEIGHT_PX
  await canvas.click({ position: { x: left - OUTSIDE_PX + ARM_LEFT_PX, y: armTop } })
  await canvas.click({ position: { x: left - OUTSIDE_PX + ARM_RIGHT_PX, y: top - OUTSIDE_PX } })
  await expect(selectors.liveRegion(page)).toHaveText('Arm added')
  await expect(porchNamed(page, 'Porch 1')).toHaveAttribute('aria-selected', 'true')
  await expect(porchNamed(page, /^Porch \d+/)).toHaveCount(1)

  await selectors.undoButton(page).click()
  await expect(porchNamed(page, 'Porch 1')).toBeVisible()
  await expect(selectors.liveRegion(page)).not.toHaveText('Arm added')
  await selectors.undoButton(page).click()
  await expect(porchNamed(page, /^Porch \d+/)).toHaveCount(0)
})
