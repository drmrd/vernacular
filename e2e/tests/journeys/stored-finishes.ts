import type { Page } from '@playwright/test'
import type { SurfaceTreatment } from '../../../core'

// What the stored project says of its finishes, read through the storage hook of `?e2e-storage`.

// The pattern of a patterned finish, the color of a plain one, and else its kind.
function finishOf(treatment: SurfaceTreatment): string {
  if (treatment.kind === 'pattern') return treatment.patternId
  if (treatment.kind === 'solid') return treatment.color.srgbHex
  return treatment.kind
}

// One line for each finish of the stored project, the kind of its surface and then the finish, such
// as "story-exterior clapboard". The ids in the keys differ from run to run, so they are left out.
// A read in the middle of a save can fail, and then it counts as no finishes, so that a poll reads
// again.
export async function storedFinishes(page: Page, id: string): Promise<string[]> {
  const files = await page.evaluate(
    (projectId) =>
      window
        .vernacularE2eStorage!.storedFilesOfProject(projectId)
        .catch((): Record<string, string> => ({})),
    id,
  )
  const { paint = {} } = JSON.parse(files[`${id}/vernacular.json`] ?? '{}') as {
    paint?: Record<string, SurfaceTreatment>
  }
  return Object.entries(paint)
    .map(([key, treatment]) => `${key.split(':')[0]} ${finishOf(treatment)}`)
    .sort()
}
