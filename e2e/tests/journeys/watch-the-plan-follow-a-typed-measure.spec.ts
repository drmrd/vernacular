import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  armTool,
  CLOSED_ROOM,
  drawClosedRoom,
  editAndWaitForTheSave,
  gotoEditor,
  openPlantedProject,
  selectors,
} from './support'

// A person types a measure in the inspector and watches the plan follow before Enter. Escape gives
// back the drawing from before the edit and leaves nothing to undo. Enter makes the whole edit one
// undo step. A value that a rule refuses says why, and the field stays open. A reload before Enter
// asks first, and a person who stays can go on with the edit.

const TYPED_WIDTH = '1.2'
const REFUSED_WIDTH = '0'
const WIDTH_RULE_SENTENCE = 'Chimney width and depth must be greater than zero'
const TYPED_COLUMN_WIDTH = '0.4'

// A press this far outside the wall's center line lands on the outer face, so the porch stands
// against the wall.
const OUTER_FACE_PX = 4
const PORCH_DEPTH_PX = 70
const PORCH_INSET_PX = 60

const drawnPlan = (page: Page): Promise<string> =>
  selectors.planCanvas(page).evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL())

/** Replaces the text of the field with the text, one key at a time, and leaves the focus there. */
async function typeOver(field: Locator, text: string): Promise<void> {
  await field.click()
  await field.press('ControlOrMeta+a')
  await field.pressSequentially(text)
  await expect(field).toHaveValue(text)
}

async function select(page: Page, name: string): Promise<void> {
  const proxy = page.getByRole('option', { name })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

/** Reloads as a person does who then chooses to stay, and gives the kind of question that was asked. */
async function reloadAndStay(page: Page): Promise<string> {
  const question = page.waitForEvent('dialog')
  const reload = page.evaluate(() => window.location.reload())
  const dialog = await question
  await dialog.dismiss()
  await reload
  return dialog.type()
}

async function placeAPorchAgainstTheRoom(page: Page): Promise<void> {
  await drawClosedRoom(page)
  await armTool(page, 'Porch')
  const canvas = selectors.planCanvas(page)
  const { left, right, bottom } = CLOSED_ROOM
  await canvas.click({ position: { x: left + PORCH_INSET_PX, y: bottom + OUTER_FACE_PX } })
  await canvas.click({
    position: { x: right - PORCH_INSET_PX, y: bottom + OUTER_FACE_PX + PORCH_DEPTH_PX },
  })
  await expect(page.getByRole('option', { name: 'Porch 1' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
}

test.describe('Watching the plan follow a typed measure', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )
  })

  test('types a chimney width that the plan follows, takes it back with Escape, and undoes it as one step', async ({
    page,
  }) => {
    await openPlantedProject(page)
    await select(page, 'Chimney 1')
    const width = page.getByLabel('Width')
    const firstWidth = await width.inputValue()
    expect(firstWidth).not.toBe(TYPED_WIDTH)
    await width.click()
    const firstPlan = await drawnPlan(page)

    await typeOver(width, TYPED_WIDTH)
    await expect.poll(() => drawnPlan(page)).not.toBe(firstPlan)
    const typedPlan = await drawnPlan(page)
    await width.press('Escape')
    await expect(width).toHaveValue(firstWidth)
    await expect.poll(() => drawnPlan(page)).toBe(firstPlan)

    await typeOver(width, TYPED_WIDTH)
    await expect.poll(() => drawnPlan(page)).toBe(typedPlan)
    await typeOver(width, REFUSED_WIDTH)
    await expect(page.getByText(WIDTH_RULE_SENTENCE)).toBeVisible()
    await expect(width).toBeFocused()
    expect(await drawnPlan(page)).toBe(typedPlan)

    await typeOver(width, TYPED_WIDTH)
    await width.press('Enter')
    await expect(page.getByText(WIDTH_RULE_SENTENCE)).toHaveCount(0)
    await selectors.undoButton(page).click()
    await expect(width).toHaveValue(firstWidth)
    await expect.poll(() => drawnPlan(page)).toBe(firstPlan)
    // The edit that Escape took back left no step, so there is nothing more to undo and one redo.
    await selectors.undoButton(page).click()
    await selectors.redoButton(page).click()
    await expect(width).toHaveValue(TYPED_WIDTH)
  })

  test('asks before a reload in the middle of an edit, and keeps the value for a person who stays', async ({
    page,
  }) => {
    await openPlantedProject(page)
    await select(page, 'Chimney 1')
    const width = page.getByLabel('Width')
    await width.click()
    const firstPlan = await drawnPlan(page)
    await typeOver(width, TYPED_WIDTH)
    await expect.poll(() => drawnPlan(page)).not.toBe(firstPlan)
    const typedPlan = await drawnPlan(page)

    expect(await reloadAndStay(page)).toBe('beforeunload')

    await expect(width).toHaveValue(TYPED_WIDTH)
    expect(await drawnPlan(page)).toBe(typedPlan)
    await editAndWaitForTheSave(page, () => width.press('Enter'))
    // Playwright's Firefox reports no load for a second reload after one that was called off.
    await page.goto('/')
    await select(page, 'Chimney 1')
    await expect(width).toHaveValue(TYPED_WIDTH)
  })

  test('types a column width that the plan of a porch follows before Enter', async ({ page }) => {
    await gotoEditor(page)
    await placeAPorchAgainstTheRoom(page)
    const columnWidth = page.getByLabel('Column width')
    const firstWidth = await columnWidth.inputValue()
    expect(firstWidth).not.toBe(TYPED_COLUMN_WIDTH)
    await columnWidth.click()
    const firstPlan = await drawnPlan(page)

    await typeOver(columnWidth, TYPED_COLUMN_WIDTH)
    await expect.poll(() => drawnPlan(page)).not.toBe(firstPlan)
    await columnWidth.press('Escape')
    await expect(columnWidth).toHaveValue(firstWidth)
    await expect.poll(() => drawnPlan(page)).toBe(firstPlan)

    await typeOver(columnWidth, TYPED_COLUMN_WIDTH)
    await columnWidth.press('Enter')
    await selectors.undoButton(page).click()
    await expect(columnWidth).toHaveValue(firstWidth)
    await expect(page.getByRole('option', { name: 'Porch 1' })).toHaveCount(1)
  })
})
