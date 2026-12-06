import type { Point, Project } from '../model/types'
import { roofBody, roofBodyHeightAt } from './roof-body'

/** The world height of the highest roof surface over a plan point, or undefined with no roof there. */
export function roofSurfaceHeightAt(
  project: Pick<Project, 'floors'>,
  point: Point,
): number | undefined {
  const heights = project.floors.flatMap((floor) =>
    (floor.roofs ?? []).flatMap((roof) => {
      const height = roofBodyHeightAt(roofBody(roof, floor), point)
      return height === undefined ? [] : [floor.elevation + height]
    }),
  )
  return heights.length === 0 ? undefined : Math.max(...heights)
}
