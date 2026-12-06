import type { Point, Project } from '../model/types'
import { roofBody, roofBodyHeightAt } from './roof-body'
import { acceptedRoof } from './roof-rules'

/**
 * The world height of the highest roof surface over a plan point, or undefined with no roof there.
 * A point on a footprint edge or vertex counts as inside, so where roofs share an edge the taller
 * surface wins. A roof that `checkedRoof` rejects is skipped, so an unchecked file never yields a
 * non-finite height; a clockwise roof is wound first.
 */
export function roofSurfaceHeightAt(
  project: Pick<Project, 'floors'>,
  point: Point,
): number | undefined {
  const heights = project.floors.flatMap((floor) =>
    (floor.roofs ?? []).flatMap((candidate) => {
      const roof = acceptedRoof(candidate)
      if (roof === undefined) return []
      const height = roofBodyHeightAt(roofBody(roof, floor), point)
      return height === undefined ? [] : [floor.elevation + height]
    }),
  )
  return heights.length === 0 ? undefined : Math.max(...heights)
}
