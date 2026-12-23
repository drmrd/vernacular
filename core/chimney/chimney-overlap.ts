import { clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { polygonArea } from '../geometry/polygon'
import { requireRule } from '../model/require-rule'
import { resolveGradeElevation } from '../model/site'
import type { Chimney, Project } from '../model/types'
import { chimneyFootprintCorners } from './chimney-footprint'
import { chimneySegments } from './chimney-segments'
import { roofHeightQueryFor } from './roof-height-query'

/** What decides on which floors the stacks of a project stand, and the stacks themselves. */
type StackedProject = Pick<Project, 'floors' | 'site' | 'chimneys'>

/** Far below a cut that anyone can see, and far above the rounding error of a turned footprint. */
const AREA_ROUNDING_MM2 = 1

function floorIdsOf(chimney: Chimney, project: StackedProject): string[] {
  const { floors, site } = project
  if (!floors.some((floor) => floor.id === chimney.baseFloorId)) return []
  const { segments } = chimneySegments(chimney, {
    floors,
    gradeElevation: resolveGradeElevation(site),
    roofHeightAt: roofHeightQueryFor(project),
  })
  return segments.map((segment) => segment.floorId)
}

/**
 * The plan area where both stacks take the same place on a floor they share. Stacks whose edges only
 * touch, and stacks that share no floor, give 0.
 */
function overlapAreaMm2(one: Chimney, other: Chimney, project: StackedProject): number {
  const bounds = insideHalfPlanes(chimneyFootprintCorners(other))
  const shared = Math.abs(polygonArea(clipToHalfPlanes(chimneyFootprintCorners(one), bounds)))
  if (shared <= AREA_ROUNDING_MM2) return 0
  const floorIds = floorIdsOf(other, project)
  return floorIdsOf(one, project).some((id) => floorIds.includes(id)) ? shared : 0
}

/** The overlap of two stacks as the project stored them, or 0 when it lacks one of them. */
function storedOverlapMm2(project: StackedProject, one: Chimney, other: Chimney): number {
  const [storedOne, storedOther] = [one, other].map(({ id }) =>
    project.chimneys?.find((chimney) => chimney.id === id),
  )
  return storedOne && storedOther ? overlapAreaMm2(storedOne, storedOther, project) : 0
}

/**
 * Whether the stack, set in the project, overlaps another stack on a floor that both stand on. Two
 * that already overlapped in `before` may keep the overlap or make it smaller, so a stored one does
 * not stop an edit of either stack.
 */
export function cutsIntoAnotherStack(
  chimney: Chimney,
  project: StackedProject,
  before: StackedProject = project,
): boolean {
  return (project.chimneys ?? [])
    .filter((other) => other.id !== chimney.id)
    .some((other) => {
      const overlap = overlapAreaMm2(chimney, other, project)
      return overlap > 0 && overlap > storedOverlapMm2(before, chimney, other) + AREA_ROUNDING_MM2
    })
}

/** Requires what `cutsIntoAnotherStack` decides: that the stack overlaps no other further. */
export function requireStackApart(
  chimney: Chimney,
  project: StackedProject,
  before: StackedProject = project,
): void {
  requireRule(
    !cutsIntoAnotherStack(chimney, project, before),
    'chimney/no-overlap',
    'The chimney would cut into another chimney',
  )
}
