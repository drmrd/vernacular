import type { Page } from '@playwright/test'
import type { FinishRegion, FinishRegionPart, SurfaceTreatment } from '../../../core'

// What the stored project says of its finishes, read through the storage hook of `?e2e-storage`.

// The pattern of a patterned finish, the color of a plain one, and else its kind.
function finishOf(treatment: SurfaceTreatment): string {
  if (treatment.kind === 'pattern') return treatment.patternId
  if (treatment.kind === 'solid') return treatment.color.srgbHex
  return treatment.kind
}

// The stored project. A read in the middle of a save can fail, and then it counts as an empty
// project, so that a poll reads again.
async function storedProject(
  page: Page,
  id: string,
): Promise<{ paint?: Record<string, SurfaceTreatment>; finishRegions?: FinishRegion[] }> {
  const files = await page.evaluate(
    (projectId) =>
      window
        .vernacularE2eStorage!.storedFilesOfProject(projectId)
        .catch((): Record<string, string> => ({})),
    id,
  )
  return JSON.parse(files[`${id}/vernacular.json`] ?? '{}')
}

// One line for each finish of the stored project, the kind of its surface and then the finish, such
// as "story-exterior clapboard". The ids in the keys differ from run to run, so they are left out.
export async function storedFinishes(page: Page, id: string): Promise<string[]> {
  const { paint = {} } = await storedProject(page, id)
  return Object.entries(paint)
    .map(([key, treatment]) => `${key.split(':')[0]} ${finishOf(treatment)}`)
    .sort()
}

// The heights of a band in whole millimeters and the walls it runs along, or else the kind of the
// part.
function placeOf(part: FinishRegionPart): string {
  if (part.kind !== 'band') return part.kind
  const { bottom, top, run } = part
  const walls = run.kind === 'all' && !run.except?.length ? 'all walls' : 'some walls'
  return `${bottom.from} ${Math.round(bottom.mm)} to ${top.from} ${Math.round(top.mm)}, ${walls}`
}

// One line for each area of the stored project, in stored order, such as
// "room Wainscot: bottom 0 to bottom 900, all walls".
export async function storedAreas(page: Page, id: string): Promise<string[]> {
  const { finishRegions = [] } = await storedProject(page, id)
  return finishRegions.map(
    ({ scope, name, parts }) => `${scope.kind} ${name}: ${parts.map(placeOf).join('; ')}`,
  )
}
