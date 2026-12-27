import { convexHull } from '../geometry/convex-hull'
import { shift } from '../geometry/vector'
import {
  normalAlong,
  offsetPath,
  pathEnd,
  pathStart,
  subPath,
  wallPath,
} from '../geometry/wall-path'
import type { Point } from '../model/types'
import { effectiveWallThickness } from '../scene/construction-profile'
import { bayFacets } from './bay-facets'
import { expandBays } from './bay-expansion'
import { facetFaceSpans } from './bay-face-measures'
import type { BayFloor, PlacedBay } from './bay-placement'

function groundOf({ bay, hostWall }: PlacedBay): Point[] {
  const hostThickness = effectiveWallThickness(hostWall)
  const facetThickness = bay.wallThickness ?? hostThickness
  const outward = bay.side === 'positive' ? 1 : -1
  const facets = bayFacets(bay, hostWall)
  const outerFaces = facetFaceSpans(bay, hostThickness, 'outer').map(({ start, end }, index) =>
    subPath(offsetPath(wallPath(facets[index]!), (outward * facetThickness) / 2), start, end),
  )
  const outerCorners = outerFaces.flatMap((face) => [pathStart(face), pathEnd(face)])
  const hostNormal = normalAlong(wallPath(hostWall), bay.position)
  const innerCorners = [outerCorners.at(0)!, outerCorners.at(-1)!].map((corner) =>
    shift(corner, hostNormal, -outward * hostThickness),
  )
  return convexHull([...outerCorners, ...innerCorners])
}

/**
 * The ground of each drawn bay of a floor: convex, counterclockwise, from the inner face of its host
 * wall to the outer faces of its facets.
 */
export function bayGrounds(floor: BayFloor): readonly (readonly Point[])[] {
  return expandBays(floor).placed.map(groundOf)
}
