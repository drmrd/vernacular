import { test, expect, type Page } from '@playwright/test'
import {
  armTool,
  CLOSED_ROOM,
  drawClosedRoom,
  editAndWaitForTheSave,
  gotoEditor,
  reloadByScript,
  selectors,
} from './support'

// A person draws a porch against a drawn room and picks Mansard in the porch inspector. The
// inspector then offers Break height and Upper pitch beside Pitch and Overhang. The form change and
// the three edits below are one undo step each: three undos give back the preset values, the newest
// first, and a fourth gives back the hip roof. Four redos bring everything back, and the values
// stay stored across a reload.

// A press lands this far outside the wall's center line, which puts it on the outer face, so the
// first corner snaps to the face and the porch stands against the wall.
const OUTER_FACE_PX = 4
const PORCH_DEPTH_PX = 70
const PORCH_INSET_PX = 60
const NEW_BREAK_HEIGHT = '0.8'
const LEVEL_UPPER_PITCH = '0'
// A period whose mansard preset already has a level deck above the break takes this pitch instead.
const SLOPED_UPPER_PITCH = '10'
const NEW_OVERHANG = '0.1'

const roofForm = (page: Page) => page.getByRole('group', { name: 'Roof form' })
const mansardButton = (page: Page) => roofForm(page).getByRole('button', { name: 'Mansard' })

async function placeAPorchAgainstTheRoom(page: Page): Promise<void> {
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

async function fillAndPressEnter(field: ReturnType<Page['getByLabel']>, text: string) {
  await field.fill(text)
  await field.press('Enter')
  await expect(field).toHaveValue(text)
}

test('puts a mansard roof on a porch, edits its values, and keeps them after a reload', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await drawClosedRoom(page)
  await placeAPorchAgainstTheRoom(page)
  await expect(page.getByLabel('Break height')).toHaveCount(0)

  await mansardButton(page).click()
  await expect(mansardButton(page)).toHaveAttribute('aria-pressed', 'true')
  const breakHeight = page.getByLabel('Break height')
  const upperPitch = page.getByLabel('Upper pitch')
  const overhang = page.getByLabel('Overhang')
  await expect(breakHeight).toBeVisible()
  await expect(upperPitch).toBeVisible()
  const presetBreakHeight = await breakHeight.inputValue()
  const presetUpperPitch = await upperPitch.inputValue()
  const presetOverhang = await overhang.inputValue()
  const newUpperPitch =
    presetUpperPitch === LEVEL_UPPER_PITCH ? SLOPED_UPPER_PITCH : LEVEL_UPPER_PITCH

  expect(presetBreakHeight).not.toBe(NEW_BREAK_HEIGHT)
  expect(presetOverhang).not.toBe(NEW_OVERHANG)

  await fillAndPressEnter(breakHeight, NEW_BREAK_HEIGHT)
  await fillAndPressEnter(upperPitch, newUpperPitch)
  await fillAndPressEnter(overhang, NEW_OVERHANG)

  await selectors.undoButton(page).click()
  await expect(overhang).toHaveValue(presetOverhang)
  await expect(upperPitch).toHaveValue(newUpperPitch)
  await selectors.undoButton(page).click()
  await expect(upperPitch).toHaveValue(presetUpperPitch)
  await expect(breakHeight).toHaveValue(NEW_BREAK_HEIGHT)
  await selectors.undoButton(page).click()
  await expect(breakHeight).toHaveValue(presetBreakHeight)
  await expect(mansardButton(page)).toHaveAttribute('aria-pressed', 'true')

  await selectors.undoButton(page).click()
  await expect(mansardButton(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByLabel('Break height')).toHaveCount(0)

  await selectors.redoButton(page).click()
  await expect(mansardButton(page)).toHaveAttribute('aria-pressed', 'true')
  await selectors.redoButton(page).click()
  await expect(breakHeight).toHaveValue(NEW_BREAK_HEIGHT)
  await selectors.redoButton(page).click()
  await expect(upperPitch).toHaveValue(newUpperPitch)
  await editAndWaitForTheSave(page, () => selectors.redoButton(page).click())
  await expect(overhang).toHaveValue(NEW_OVERHANG)

  await reloadByScript(page)
  const porch = page.getByRole('option', { name: 'Porch 1' })
  await porch.focus()
  await page.keyboard.press('Enter')
  await expect(porch).toHaveAttribute('aria-selected', 'true')
  await expect(mansardButton(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Break height')).toHaveValue(NEW_BREAK_HEIGHT)
  await expect(page.getByLabel('Upper pitch')).toHaveValue(newUpperPitch)
  await expect(page.getByLabel('Overhang')).toHaveValue(NEW_OVERHANG)
})
