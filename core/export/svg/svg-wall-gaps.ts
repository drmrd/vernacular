import { shift } from '../../geometry/vector'
import type { Point } from '../../model/types'
import type { OpeningSceneNode } from '../../scene/scene-graph'

/** The opening's two jamb points on the host wall centerline, near jamb first. */
export function openingJambPoints(opening: OpeningSceneNode): [Point, Point] {
  const halfWidth = opening.width / 2
  return [
    shift(opening.center, opening.along, -halfWidth),
    shift(opening.center, opening.along, halfWidth),
  ]
}
