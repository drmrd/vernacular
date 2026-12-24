import { test, expect, type Page } from '@playwright/test'
import { drawClosedRoom, gotoEditor, projectIdOfAddress, selectors } from './support'

// With nothing selected, the inspector shows the heights of the active floor. The journey draws a
// room, adds a floor above it, and sets the ceiling height and then the story height of the ground
// floor. The floor structure above follows both, and the upper floor moves to the new story height,
// which the stored project shows. A story too low for the ceiling is refused with its reason. Undo
// takes each height back as one step, and then the added floor.

// Lengths in feet, the unit of a new project.
const NEW_CEILING = '8.5'
const NEW_STORY = '10'
const LOW_STORY = '8'
const STRUCTURE_UNDER_THE_NEW_STORY = '1.5'
const NEW_CEILING_MM = 2590.8
const NEW_STORY_MM = 3048
const FIT_SENTENCE =
  'The ceiling of a story must leave room for the floor above. Lower the ceiling or make the story taller.'

const UPPER_FLOOR = '2nd Floor'
const TENTHS_PER_MM = 10

interface StoredFloor {
  name: string
  elevation: number
  defaultCeilingHeight: number
}

const inTenthsOfAMillimeter = (mm: number) => Math.round(mm * TENTHS_PER_MM) / TENTHS_PER_MM

// The elevation and the ceiling height of every floor of the stored project, read through the
// storage hook. The inspector shows no elevation, so this is where the upper floor shows. A read in
// the middle of a save can fail, and then it counts as no floors, so that a poll reads again.
async function storedHeights(page: Page, id: string) {
  const path = `${id}/vernacular.json`
  const files = await page.evaluate(
    (projectId) =>
      window
        .vernacularE2eStorage!.storedFilesOfProject(projectId)
        .catch((): Record<string, string> => ({})),
    id,
  )
  const { floors } = JSON.parse(files[path] ?? '{"floors":[]}') as { floors: StoredFloor[] }
  return floors.map((floor) => ({
    name: floor.name,
    elevation: inTenthsOfAMillimeter(floor.elevation),
    ceiling: inTenthsOfAMillimeter(floor.defaultCeilingHeight),
  }))
}

const field = (page: Page, name: string) =>
  page.getByRole('complementary', { name: 'Inspector' }).getByRole('textbox', { name })

async function typeAndPressEnter(page: Page, name: string, text: string): Promise<void> {
  await field(page, name).fill(text)
  await field(page, name).press('Enter')
}

test('sets the ceiling and story height of a floor, moves the floor above, and undoes each as one step', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Headless WebKit does not render the editor shell, so the plan is unreachable',
  )

  await gotoEditor(page, '?e2e-storage')
  await page.waitForFunction(() => window.vernacularE2eStorage !== undefined)
  await drawClosedRoom(page)
  await selectors.addFloorButton(page).click()
  await expect(page.getByRole('button', { name: 'Ground', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const ceiling = field(page, 'Ceiling height')
  const story = field(page, 'Story height')
  const structure = field(page, 'Floor structure above')
  const startCeiling = await ceiling.inputValue()
  const startStory = await story.inputValue()
  const startStructure = await structure.inputValue()
  const id = await projectIdOfAddress(page)
  let start: Awaited<ReturnType<typeof storedHeights>> = []
  await expect
    .poll(async () => {
      start = await storedHeights(page, id)
      return start
    })
    .toHaveLength(2)
  const [ground, upper] = start
  const withTheNewCeiling = [{ ...ground!, ceiling: NEW_CEILING_MM }, upper!]
  const withTheNewStory = [withTheNewCeiling[0]!, { ...upper!, elevation: NEW_STORY_MM }]

  await typeAndPressEnter(page, 'Ceiling height', NEW_CEILING)
  await expect(structure).not.toHaveValue(startStructure)
  const structureUnderTheNewCeiling = await structure.inputValue()
  await expect(story).toHaveValue(startStory)
  await expect.poll(() => storedHeights(page, id)).toEqual(withTheNewCeiling)

  await typeAndPressEnter(page, 'Story height', NEW_STORY)
  await expect(structure).toHaveValue(STRUCTURE_UNDER_THE_NEW_STORY)
  await expect(ceiling).toHaveValue(NEW_CEILING)
  await expect.poll(() => storedHeights(page, id)).toEqual(withTheNewStory)

  await typeAndPressEnter(page, 'Story height', LOW_STORY)
  await expect(page.getByRole('alert').filter({ hasText: FIT_SENTENCE })).toBeVisible()
  await expect(story).toHaveAttribute('aria-invalid', 'true')
  await expect(structure).toHaveValue(STRUCTURE_UNDER_THE_NEW_STORY)
  await story.press('Escape')
  await expect(story).toHaveValue(NEW_STORY)
  await expect(page.getByText(FIT_SENTENCE)).toHaveCount(0)

  await selectors.undoButton(page).click()
  await expect(story).toHaveValue(startStory)
  await expect(ceiling).toHaveValue(NEW_CEILING)
  await expect(structure).toHaveValue(structureUnderTheNewCeiling)
  await expect.poll(() => storedHeights(page, id)).toEqual(withTheNewCeiling)

  await selectors.undoButton(page).click()
  await expect(ceiling).toHaveValue(startCeiling)
  await expect(structure).toHaveValue(startStructure)
  await expect.poll(() => storedHeights(page, id)).toEqual(start)

  // The refused story left no step, so the next one takes back the added floor.
  await selectors.undoButton(page).click()
  await expect(selectors.floorButton(page, UPPER_FLOOR)).toHaveCount(0)
  await expect(story).toHaveCount(0)
  await expect.poll(() => storedHeights(page, id)).toEqual([ground])
})
