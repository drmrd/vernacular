import { resolveGradeElevation } from '../model/site'
import { standsOverStory } from '../model/story-below'
import type { Floor, Project } from '../model/types'
import { houseSolids } from './house-solids'
import type { PorchContext } from './porch-levels'

/** All that a porch on the floor needs to know about its house, as the project has it now. */
export function porchContextOf(
  project: Pick<Project, 'floors' | 'site' | 'chimneys'>,
  floor: Floor,
): PorchContext {
  const gradeElevation = resolveGradeElevation(project.site)
  return {
    floor,
    gradeElevation,
    overStory: standsOverStory(project.floors, floor, gradeElevation),
    solids: houseSolids(project),
  }
}
