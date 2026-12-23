import { test, expect, type Page } from '@playwright/test'
import { armTool, drawClosedRoom, gotoEditor, selectors } from './support'

// The owner roofs a drawn room, picks Mansard in the inspector, edits the break, and gives the
// roof a flat deck by setting the pitch above the break to 0. The finish list then offers the
// deck. The break height, the pitch above it, and the form change are one undo step each: three
// undos give back the preset pitch, the preset break height, and then the hip. A fourth would
// remove the roof itself.

const NEW_BREAK_HEIGHT = '1.5'
const LEVEL_UPPER_PITCH = '0'

const form = (page: Page) => page.getByRole('group', { name: 'Form' })
const formButton = (page: Page, name: string) => form(page).getByRole('button', { name })
const appliesTo = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Applies to' }).getByRole('button', { name, exact: true })

async function selectTheRoof(page: Page): Promise<void> {
  const proxy = page.getByRole('option', { name: 'Roof 1' })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

test('picks Mansard in the inspector, edits its break, gives it a deck, and undoes the changes', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await drawClosedRoom(page)
  await armTool(page, 'Roof')
  await page.getByRole('button', { name: 'Cover this story' }).click()
  await selectTheRoof(page)
  await expect(formButton(page, 'Hip')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Break height')).toHaveCount(0)

  await formButton(page, 'Mansard').click()
  await expect(formButton(page, 'Mansard')).toHaveAttribute('aria-pressed', 'true')
  const breakHeight = page.getByLabel('Break height')
  const upperPitch = page.getByLabel('Upper pitch')
  await expect(breakHeight).toBeVisible()
  await expect(upperPitch).toBeVisible()
  const presetBreakHeight = await breakHeight.inputValue()
  const presetUpperPitch = await upperPitch.inputValue()
  expect(presetBreakHeight).not.toBe(NEW_BREAK_HEIGHT)
  expect(presetUpperPitch).not.toBe(LEVEL_UPPER_PITCH)
  await expect(appliesTo(page, 'Deck')).toHaveCount(0)

  await breakHeight.fill(NEW_BREAK_HEIGHT)
  await breakHeight.press('Enter')
  await expect(breakHeight).toHaveValue(NEW_BREAK_HEIGHT)
  await upperPitch.fill(LEVEL_UPPER_PITCH)
  await upperPitch.press('Enter')
  await expect(upperPitch).toHaveValue(LEVEL_UPPER_PITCH)
  await expect(appliesTo(page, 'Deck')).toBeVisible()

  await selectors.undoButton(page).click()
  await expect(upperPitch).toHaveValue(presetUpperPitch)
  await expect(breakHeight).toHaveValue(NEW_BREAK_HEIGHT)
  await expect(appliesTo(page, 'Deck')).toHaveCount(0)

  await selectors.undoButton(page).click()
  await expect(breakHeight).toHaveValue(presetBreakHeight)
  await expect(formButton(page, 'Mansard')).toHaveAttribute('aria-pressed', 'true')

  await selectors.undoButton(page).click()
  await expect(formButton(page, 'Hip')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Break height')).toHaveCount(0)
})
