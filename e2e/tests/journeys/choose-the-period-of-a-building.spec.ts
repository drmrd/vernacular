import { test, expect, type Locator, type Page } from '@playwright/test'
import {
  armTool,
  CLOSED_ROOM,
  drawClosedRoom,
  editAndWaitForTheSave,
  gotoEditor,
  projectIdOfAddress,
  reloadByScript,
  selectors,
} from './support'

// A new project has no building period. The journey draws a room, picks Victorian for the project,
// which the rail and the floor select then name, and draws a porch, which starts with round columns
// and a hip roof. Undo takes back the porch and then the period, one step each. A floor period of its
// own and the period of the project both come back after a reload.

const VICTORIAN = 'Victorian, c. 1837-1901'

// A press lands this far outside the wall's center line, which puts it on the outer face.
const OUTER_FACE_PX = 4
// The porch reaches this far out from the wall, and starts this far in from the room's corners.
const PORCH_DEPTH_PX = 70
const PORCH_INSET_PX = 60
// A point of the plan with nothing drawn on it. An undo that takes back a placed porch leaves it
// selected, so the inspector shows its period fields again only after a click here with the Select
// tool has cleared the selection.
const EMPTY_PLAN = { x: 60, y: 60 }

const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' })
const projectPeriod = (page: Page) =>
  inspector(page).getByRole('combobox', { name: 'Project period' })
const floorPeriod = (page: Page) => inspector(page).getByRole('combobox', { name: 'Floor period' })
const shownChoice = (select: Locator) => select.locator('option:checked')
// The subtitle under the project name in the rail. It has no role or name of its own.
const railPeriod = (page: Page) => page.locator('.project-identity__period')
const porch = (page: Page) => page.getByRole('option', { name: 'Porch 1' })
const choiceIn = (page: Page, group: string, name: string) =>
  inspector(page).getByRole('group', { name: group }).getByRole('button', { name })

// The period of the stored project and of each of its floors, read through the storage hook. A read
// in the middle of a save can fail, and then it counts as no project, so that a poll reads again.
async function storedPeriods(page: Page, id: string) {
  const path = `${id}/vernacular.json`
  const files = await page.evaluate(
    (projectId) =>
      window
        .vernacularE2eStorage!.storedFilesOfProject(projectId)
        .catch((): Record<string, string> => ({})),
    id,
  )
  const { meta, floors } = JSON.parse(files[path] ?? '{"meta":{},"floors":[]}') as {
    meta: { period?: string }
    floors: { name: string; periodOverride?: string }[]
  }
  return {
    project: meta.period,
    floors: floors.map((floor) => ({ name: floor.name, period: floor.periodOverride })),
  }
}

async function drawPorchAgainstTheFrontWall(page: Page): Promise<void> {
  await armTool(page, 'Porch')
  const canvas = selectors.planCanvas(page)
  const { left, right, bottom } = CLOSED_ROOM
  await canvas.click({ position: { x: left + PORCH_INSET_PX, y: bottom + OUTER_FACE_PX } })
  await canvas.click({
    position: { x: right - PORCH_INSET_PX, y: bottom + OUTER_FACE_PX + PORCH_DEPTH_PX },
  })
  await expect(porch(page)).toHaveAttribute('aria-selected', 'true')
}

async function expectNoPeriod(page: Page): Promise<void> {
  await expect(projectPeriod(page)).toHaveValue('unknown')
  await expect(shownChoice(projectPeriod(page))).toHaveText('Not set')
  await expect(shownChoice(floorPeriod(page))).toHaveText('Inherit (Not set)')
  await expect(railPeriod(page)).toHaveCount(0)
}

test('picks the period of a project, draws a porch in it, and keeps a floor period after a reload', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page, '?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  await expectNoPeriod(page)
  await drawClosedRoom(page)
  const id = await projectIdOfAddress(page)

  await projectPeriod(page).selectOption('victorian')
  await expect(railPeriod(page)).toHaveText(VICTORIAN)
  await expect(shownChoice(floorPeriod(page))).toHaveText('Inherit (Victorian)')

  await drawPorchAgainstTheFrontWall(page)
  await expect(choiceIn(page, 'Supports', 'Round')).toHaveAttribute('aria-pressed', 'true')
  await expect(choiceIn(page, 'Roof form', 'Hip')).toHaveAttribute('aria-pressed', 'true')
  await expect
    .poll(() => storedPeriods(page, id))
    .toEqual({ project: 'victorian', floors: [{ name: 'Ground' }] })

  await selectors.undoButton(page).click()
  await expect(porch(page)).toHaveCount(0)
  await expect(railPeriod(page)).toHaveText(VICTORIAN)
  await selectors.undoButton(page).click()
  await expect(railPeriod(page)).toHaveCount(0)
  await selectors.selectTool(page).click()
  await selectors.planCanvas(page).click({ position: EMPTY_PLAN })
  await expectNoPeriod(page)
  // The room is still there, so the two steps were the porch and the period.
  await expect(selectors.roomProxies(page)).toHaveCount(1)

  await projectPeriod(page).selectOption('victorian')
  await editAndWaitForTheSave(page, async () => {
    await floorPeriod(page).selectOption('interwar')
  })
  await reloadByScript(page)

  await expect(projectPeriod(page)).toHaveValue('victorian')
  await expect(floorPeriod(page)).toHaveValue('interwar')
  await expect(railPeriod(page)).toHaveText(VICTORIAN)
  await expect
    .poll(() => storedPeriods(page, id))
    .toEqual({ project: 'victorian', floors: [{ name: 'Ground', period: 'interwar' }] })
})
