import { test, expect, type Page } from '@playwright/test'
import { armTool, gotoEditor, openPlantedProject, selectors, selectWallTool } from './support'

// A roof and a chimney stack have an inspector like any other element. Selecting one through its
// accessibility proxy shows its fields; a committed value is one command that one undo takes back.

const NEW_STACK_WIDTH = '1.2'
const NEW_ROOF_PITCH_DEGREES = '35'
const NEW_ROOF_PITCH_SHOWN = '35.0'
const PANEL_SCROLL_PX = 400

// The corners of an L-shaped story in canvas pixels: a wide body at the top of the plan, and a
// narrower wing that runs down from its left end.
const L_SHAPED_STORY = [
  { x: 200, y: 150 },
  { x: 500, y: 150 },
  { x: 500, y: 280 },
  { x: 310, y: 280 },
  { x: 310, y: 400 },
  { x: 200, y: 400 },
]

async function selectThroughProxy(page: Page, name: string): Promise<void> {
  const proxy = page.getByRole('option', { name })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

async function drawLShapedStory(page: Page): Promise<void> {
  await selectWallTool(page)
  const canvas = selectors.planCanvas(page)
  for (const position of [...L_SHAPED_STORY, ...L_SHAPED_STORY.slice(0, 1)]) {
    await canvas.click({ position })
  }
  await expect(selectors.roomProxies(page)).toHaveCount(1)
}

test.describe('Editing a roof and a chimney in the inspector', () => {
  test('a new stack width and a new roof form and pitch each take undo to give the first back', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )

    await openPlantedProject(page)

    await selectThroughProxy(page, 'Chimney 1')
    await expect(page.getByRole('heading', { name: 'Chimney 1' })).toBeVisible()
    const width = page.getByLabel('Width')
    const firstWidth = await width.inputValue()
    expect(firstWidth).not.toBe(NEW_STACK_WIDTH)

    await width.fill(NEW_STACK_WIDTH)
    await width.press('Enter')
    await expect(width).toHaveValue(NEW_STACK_WIDTH)
    await selectors.undoButton(page).click()
    await expect(width).toHaveValue(firstWidth)

    await selectThroughProxy(page, 'Roof 1')
    const form = page.getByRole('group', { name: 'Form' })
    const hip = form.getByRole('button', { name: 'Hip' })
    const gable = form.getByRole('button', { name: 'Gable' })
    await expect(hip).toHaveAttribute('aria-pressed', 'true')
    const pitch = page.getByLabel('Pitch')
    await expect(pitch).toBeInViewport()
    // The panel scrolls down only: a field that sits beside the others instead of below stays hidden.
    await pitch.hover()
    await page.mouse.wheel(0, PANEL_SCROLL_PX)
    await expect(page.getByLabel('Plate height')).toBeInViewport()
    const firstPitch = await pitch.inputValue()

    await gable.click()
    await expect(gable).toHaveAttribute('aria-pressed', 'true')
    await pitch.fill(NEW_ROOF_PITCH_DEGREES)
    await pitch.press('Enter')
    await expect(pitch).toHaveValue(NEW_ROOF_PITCH_SHOWN)

    await selectors.undoButton(page).click()
    await expect(pitch).toHaveValue(firstPitch)
    await selectors.undoButton(page).click()
    await expect(hip).toHaveAttribute('aria-pressed', 'true')
  })

  test('a wing of a covered story takes a gable on its free end alone and reads as gable until undo', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName === 'webkit',
      'Headless WebKit does not render the editor shell, so the plan is unreachable',
    )

    await gotoEditor(page)
    await drawLShapedStory(page)
    await armTool(page, 'Roof')
    await page.getByRole('button', { name: 'Cover this story' }).click()
    await expect(selectors.liveRegion(page)).toHaveText('Story covered with 2 roofs')

    // The larger body comes first in the list, so the wing is the second roof.
    await selectThroughProxy(page, 'Roof 2')
    const form = page.getByRole('group', { name: 'Form' })
    const hip = form.getByRole('button', { name: 'Hip' })
    const gable = form.getByRole('button', { name: 'Gable' })
    await expect(hip).toHaveAttribute('aria-pressed', 'true')

    await gable.click()
    await expect(gable).toHaveAttribute('aria-pressed', 'true')
    await expect(form.getByText('Mixed')).toHaveCount(0)

    // "By side" lists the eaves. The joined end at the north stays one; the free end is a gable.
    const gutters = page.getByRole('group', { name: 'Gutters' })
    await gutters.getByText('By side', { exact: true }).click()
    await expect(gutters.getByRole('checkbox', { name: 'North side' })).toHaveCount(1)
    await expect(gutters.getByRole('checkbox', { name: 'South side' })).toHaveCount(0)

    await selectors.undoButton(page).click()
    await expect(hip).toHaveAttribute('aria-pressed', 'true')
  })
})
