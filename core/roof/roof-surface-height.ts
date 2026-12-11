import { acceptedPorch } from '../porch/porch-rules'
import { porchRoof } from '../porch/porch-roof'
import type { Roof } from '../model/roof'
import type { Floor, Point, Project } from '../model/types'
import { roofBody, roofBodyHeightAt } from './roof-body'
import { acceptedRoof } from './roof-rules'

/**
 * The world height of the highest roof surface over a plan point, or undefined with no roof there.
 * A point on a footprint edge or vertex counts as inside, so where roofs share an edge the taller
 * surface wins. The roofs of porches count too. A roof that `checkedRoof` rejects is skipped, so an
 * unchecked file never yields a non-finite height; a clockwise roof is wound first. A porch that
 * `checkedPorch` rejects, or one with no roof, adds nothing.
 */
export function roofSurfaceHeightAt(
  project: Pick<Project, 'floors'>,
  point: Point,
): number | undefined {
  const heights = project.floors.flatMap((floor) =>
    [...(floor.roofs ?? []), ...porchRoofsOf(floor)].flatMap((candidate) => {
      const roof = acceptedRoof(candidate)
      if (roof === undefined) return []
      const height = roofBodyHeightAt(roofBody(roof, floor), point)
      return height === undefined ? [] : [floor.elevation + height]
    }),
  )
  return heights.length === 0 ? undefined : Math.max(...heights)
}

function porchRoofsOf(floor: Floor): Roof[] {
  return (floor.porches ?? []).flatMap((porch) => {
    const accepted = acceptedPorch(porch)
    const roof = accepted === undefined ? undefined : porchRoof(accepted)
    return roof === undefined ? [] : [roof]
  })
}
