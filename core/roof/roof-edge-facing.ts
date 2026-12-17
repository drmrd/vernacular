import { directionAngle, leftPerp, negate, subtract } from '../geometry/vector'
import type { Roof } from '../model/roof'

export type CompassPoint =
  | 'north'
  | 'northeast'
  | 'east'
  | 'southeast'
  | 'south'
  | 'southwest'
  | 'west'
  | 'northwest'

const COMPASS_POINTS: readonly CompassPoint[] = [
  'north',
  'northeast',
  'east',
  'southeast',
  'south',
  'southwest',
  'west',
  'northwest',
]

const FULL_TURN = 2 * Math.PI
const QUARTER_TURN = Math.PI / 2
const COMPASS_POINT_SPAN = FULL_TURN / COMPASS_POINTS.length

/**
 * The compass point a roof edge faces outward, or undefined for an unknown edge.
 * `northBearing` is the site north bearing in radians, plan-up to true north,
 * counterclockwise positive. An exact tie between two compass points goes to the
 * next point clockwise.
 */
export function roofEdgeFacing(
  roof: Roof,
  edgeId: string,
  northBearing = 0,
): CompassPoint | undefined {
  const index = roof.outline.findIndex((edge) => edge.id === edgeId)
  if (index < 0) return undefined
  const along = subtract(
    roof.outline[(index + 1) % roof.outline.length]!.start,
    roof.outline[index]!.start,
  )
  const outward = negate(leftPerp(along))
  const clockwiseFromNorth = QUARTER_TURN + northBearing - directionAngle(outward)
  const turns = Math.round(clockwiseFromNorth / COMPASS_POINT_SPAN)
  const wrapped = ((turns % COMPASS_POINTS.length) + COMPASS_POINTS.length) % COMPASS_POINTS.length
  return COMPASS_POINTS[wrapped]
}
