import type { Point, Project } from '../model/types'
import { roofBodyHeightAt } from './roof-body'
import { placedRoofBodies } from './placed-roof-bodies'

/**
 * The world height of the highest roof surface over a plan point, or undefined with no roof there.
 * A point on a footprint edge or vertex counts as inside, so where roofs share an edge the taller
 * surface wins. The roofs of porches count too. `placedRoofBodies` decides which roofs and porches
 * count, so an unchecked file never yields a non-finite height.
 */
export function roofSurfaceHeightAt(
  project: Pick<Project, 'floors'>,
  point: Point,
): number | undefined {
  const heights = placedRoofBodies(project).flatMap(({ body, elevation }) => {
    const height = roofBodyHeightAt(body, point)
    return height === undefined ? [] : [elevation + height]
  })
  return heights.length === 0 ? undefined : Math.max(...heights)
}
