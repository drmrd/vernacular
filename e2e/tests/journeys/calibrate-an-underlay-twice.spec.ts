import { test, expect, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

import { gotoEditor, selectors } from './support'

const underlayFixture = fileURLToPath(new URL('../../fixtures/underlay.png', import.meta.url))

// The two marks lie 750 image pixels apart, so this distance in millimeters doubles the scale of a
// new image, which is 1 mm for each pixel.
const KNOWN_DISTANCE = '1500'

// Canvas points. The image grows from the top left corner of a new plan, so a mark on it moves to
// twice its distance from that corner when the scale doubles.
const FIRST_MARK = { x: 60, y: 80 }
const FIRST_MARK_AT_DOUBLE_SCALE = { x: 120, y: 160 }
const SECOND_MARK = { x: 120, y: 80 }

async function loadUnderlay(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Underlay' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('menuitem', { name: 'Load image' }).click()
  await (await chooser).setFiles(underlayFixture)
}

const unitPicker = (page: Page) => page.getByRole('group', { name: 'Known distance unit' })

// The tool rail is narrow and cuts off what is wider than it.
async function expectTheUnitPickerWhole(page: Page): Promise<void> {
  await unitPicker(page).scrollIntoViewIfNeeded()
  // Scrolling to the picker may also scroll sideways, which would hide that it is cut off.
  const railBody = page.locator('.ds-app-frame__rail .ds-app-frame__pane-body')
  await railBody.evaluate((body) => (body.scrollLeft = 0))
  await expect(unitPicker(page)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('textbox', { name: 'Known distance' })).toBeInViewport({ ratio: 1 })
}

// Starts a calibration from the flyout, then closes the flyout, which can cover the marks.
async function startCalibration(page: Page): Promise<void> {
  const launcher = page.getByRole('button', { name: 'Underlay' })
  await launcher.click()
  await page.getByRole('button', { name: 'Calibrate' }).click()
  await unitPicker(page).getByRole('button', { name: 'mm', exact: true }).click()
  await page.getByRole('textbox', { name: 'Known distance' }).fill(KNOWN_DISTANCE)
  await launcher.click()
  await expect(page.getByRole('textbox', { name: 'Known distance' })).toHaveCount(0)
}

async function expectCalibrationEnded(page: Page): Promise<void> {
  await expect(selectors.selectTool(page)).toHaveAttribute('aria-checked', 'true')
}

// The painted plan, read two frames on, so that the last change is on it.
function paintedPlan(page: Page): Promise<string> {
  return selectors.planCanvas(page).evaluate(async (canvas) => {
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    await nextFrame()
    await nextFrame()
    return (canvas as HTMLCanvasElement).toDataURL()
  })
}

test('calibrates an image again to the same scale when an undo comes between the two clicks', async ({
  page,
}) => {
  await gotoEditor(page)
  await page.getByRole('button', { name: 'Metric', exact: true }).click()
  const canvas = selectors.planCanvas(page)
  const emptyPlan = await paintedPlan(page)
  await loadUnderlay(page)
  await expect.poll(() => paintedPlan(page)).not.toBe(emptyPlan)
  const uncalibrated = await paintedPlan(page)

  await startCalibration(page)
  await canvas.click({ position: FIRST_MARK })
  await canvas.click({ position: SECOND_MARK })
  await expectCalibrationEnded(page)
  const calibrated = await paintedPlan(page)
  expect(calibrated).not.toBe(uncalibrated)

  // The undo takes the first calibration back while the second one is under way. The first mark
  // moves with the image, so the same distance over the same marks gives the same scale.
  await startCalibration(page)
  await canvas.click({ position: FIRST_MARK_AT_DOUBLE_SCALE })
  await selectors.undoButton(page).click()
  await canvas.click({ position: SECOND_MARK })
  await expectCalibrationEnded(page)
  await expect.poll(() => paintedPlan(page)).toBe(calibrated)
})

for (const system of ['Imperial', 'Metric']) {
  test(`shows each unit of the known distance in the tool rail of a project in ${system} units`, async ({
    page,
  }) => {
    await gotoEditor(page)
    await page.getByRole('button', { name: system, exact: true }).click()
    await loadUnderlay(page)
    await page.getByRole('button', { name: 'Underlay' }).click()
    await page.getByRole('button', { name: 'Calibrate' }).click()

    await expectTheUnitPickerWhole(page)
  })
}
