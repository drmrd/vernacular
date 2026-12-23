import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  captureLiveFrame,
  chooseDrafting,
  settledLiveFrame,
  waitForLiveCanvasReady,
} from '../live-pane-frames'
import { configureGpuChromiumOnMac, guardLiveSceneSupport } from '../live-webgpu'
import {
  armTool,
  drawClosedRoom,
  editAndWaitForTheSave,
  gotoEditor,
  reloadByScript,
  selectors,
} from './support'

// The owner roofs a drawn room, gives one eave a box gutter in the inspector, changes its size and
// its lining, and gives the lining a color. The plan draws the back edge of the trough. Five undos
// take the gutter away again, five redos bring it back, and it is still there after a reload. A
// second journey looks at the gutters in the 3D view. It needs a WebGPU adapter, so it skips on the
// Linux runners, and the macOS live-view job runs it.

const SIDE = 'South side'
const NEW_WIDTH = '0.75'
const NEW_DEPTH = '0.5'
const NEW_LINER = 'copper'
const LINING_COLOR = 'Oxblood'
// The edits of the first journey: the gutter, its width, its depth, its liner, and its color.
const EDIT_COUNT = 5

configureGpuChromiumOnMac()

// A test takes about four seconds on the development Mac. The limit is the one of the other
// live-view journeys, because the macOS runner is slower.
const TEST_TIMEOUT_MS = 120_000
test.beforeEach(() => {
  test.setTimeout(TEST_TIMEOUT_MS)
})

const gutters = (page: Page) => page.getByRole('group', { name: 'Gutters' })
const allEaves = (page: Page) =>
  page.getByRole('checkbox', { name: 'Box gutters on all eaves', exact: true })
const sideBox = (page: Page) => gutters(page).getByRole('checkbox', { name: SIDE, exact: true })
const widthField = (page: Page) => page.getByLabel(`${SIDE} gutter width`, { exact: true })
const depthField = (page: Page) => page.getByLabel(`${SIDE} gutter depth`, { exact: true })
const linerField = (page: Page) => page.getByLabel(`${SIDE} liner`, { exact: true })
const liningScope = (page: Page) =>
  page.getByRole('group', { name: 'Applies to' }).getByRole('button', { name: 'Gutter lining' })
const colorChip = (page: Page) => page.getByRole('button', { name: LINING_COLOR, exact: true })
const clearLining = (page: Page) => page.getByRole('button', { name: 'Same as the liner' })

// The plan canvas is a 2D canvas, which keeps its drawing buffer, so its pixels read straight
// back as a data URL.
function planPixels(page: Page): Promise<string> {
  return selectors
    .planCanvas(page)
    .evaluate((element) => (element as HTMLCanvasElement).toDataURL('image/png'))
}

async function selectTheRoof(page: Page): Promise<void> {
  const proxy = page.getByRole('option', { name: 'Roof 1' })
  await proxy.focus()
  await page.keyboard.press('Enter')
  await expect(proxy).toHaveAttribute('aria-selected', 'true')
}

async function coverTheRoomAndSelectTheRoof(page: Page): Promise<void> {
  await drawClosedRoom(page)
  await armTool(page, 'Roof')
  await page.getByRole('button', { name: 'Cover this story' }).click()
  await selectTheRoof(page)
}

async function openBySide(page: Page): Promise<void> {
  await gutters(page).getByText('By side', { exact: true }).click()
  await expect(sideBox(page)).toBeVisible()
}

async function fillAndPressEnter(field: Locator, text: string): Promise<void> {
  await expect(field).not.toHaveValue(text)
  await field.fill(text)
  await field.press('Enter')
  await expect(field).toHaveValue(text)
}

async function expectTheEditedGutter(page: Page): Promise<void> {
  await expect(sideBox(page)).toBeChecked()
  await expect(widthField(page)).toHaveValue(NEW_WIDTH)
  await expect(depthField(page)).toHaveValue(NEW_DEPTH)
  await expect(linerField(page)).toHaveValue(NEW_LINER)
  await liningScope(page).click()
  await expect(colorChip(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(clearLining(page)).toBeVisible()
}

async function expectNoGutter(page: Page): Promise<void> {
  await expect(allEaves(page)).not.toBeChecked()
  await expect(sideBox(page)).not.toBeChecked()
  await expect(widthField(page)).toHaveCount(0)
  await expect(liningScope(page)).toHaveCount(0)
  await expect(clearLining(page)).toHaveCount(0)
}

test('adds a box gutter to an eave, changes its size and lining, and keeps it after a reload', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await coverTheRoomAndSelectTheRoof(page)
  await expect(allEaves(page)).not.toBeChecked()
  await expect(page.getByLabel('Gutter width')).toHaveCount(0)
  await expect(liningScope(page)).toHaveCount(0)
  const planWithoutGutter = await planPixels(page)

  await openBySide(page)
  await sideBox(page).check()
  await expect(allEaves(page)).toBeChecked({ indeterminate: true })
  await expect.poll(() => planPixels(page)).not.toBe(planWithoutGutter)
  const planWithPresetGutter = await planPixels(page)

  await fillAndPressEnter(widthField(page), NEW_WIDTH)
  await expect.poll(() => planPixels(page)).not.toBe(planWithPresetGutter)
  await fillAndPressEnter(depthField(page), NEW_DEPTH)
  await expect(linerField(page)).not.toHaveValue(NEW_LINER)
  await linerField(page).selectOption(NEW_LINER)
  await liningScope(page).click()
  await expect(clearLining(page)).toHaveCount(0)
  await colorChip(page).click()
  await expectTheEditedGutter(page)
  const planWithGutter = await planPixels(page)

  for (let step = 0; step < EDIT_COUNT; step += 1) await selectors.undoButton(page).click()
  await expectNoGutter(page)
  await expect.poll(() => planPixels(page)).toBe(planWithoutGutter)

  for (let step = 1; step < EDIT_COUNT; step += 1) await selectors.redoButton(page).click()
  await editAndWaitForTheSave(page, () => selectors.redoButton(page).click())
  await expectTheEditedGutter(page)
  await expect.poll(() => planPixels(page)).toBe(planWithGutter)

  await reloadByScript(page)
  await selectTheRoof(page)
  await openBySide(page)
  await expect(allEaves(page)).toBeChecked({ indeterminate: true })
  await expectTheEditedGutter(page)
})

// The live view draws through WebGPU and keeps no image baseline, so the journey compares the
// frames of one run with each other. The drafting look draws them quickly.
test('draws the box gutters of a roof in the 3D view and takes them away on undo', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page)
  await guardLiveSceneSupport(page, 'the box gutter journey')
  await coverTheRoomAndSelectTheRoof(page)
  await page.getByRole('button', { name: '3D view' }).click()
  await waitForLiveCanvasReady(page)
  // One floor alone is drawn without the roof above it.
  await page.getByRole('button', { name: 'Whole building' }).click()
  await chooseDrafting(page)
  const bare = await settledLiveFrame(page)

  await allEaves(page).check()
  await expect.poll(async () => (await captureLiveFrame(page)).equals(bare)).toBe(false)

  await selectors.undoButton(page).click()
  await expect(allEaves(page)).not.toBeChecked()
  await expect.poll(async () => (await captureLiveFrame(page)).equals(bare)).toBe(true)
})
