import type { Point, Project } from '../model/types'
import type { Roof } from '../model/roof'
import { roofBody, roofBodyHeightAt } from './roof-body'
import { checkedRoof } from './roof-rules'

function acceptedRoof(roof: Roof): Roof | undefined {
  try {
    return checkedRoof(roof)
  } catch {
    return undefined
  }
}

/**
 * The world height of the highest roof surface over a plan point, or undefined with no roof there.
 * A roof that `checkedRoof` rejects is ignored, the same convention as `deriveRoofGeometry`.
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
