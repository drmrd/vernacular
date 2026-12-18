import type { Point } from '../model/types'
import { polygonArea } from './polygon'
import { directionAngle, leftPerp, negate, subtract } from './vector'

export type CompassPoint =
  | 'north'
  | 'northeast'
  | 'east'
  | 'southeast'
  | 'south'
  | 'southwest'
  | 'west'
  | 'northwest'

/** An edge of a closed outline: it starts at `start` and runs to the next edge's start. */
export interface FacingEdge {
  id: string
  start: Point
}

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
 * The compass point an outline edge faces outward, or undefined for an unknown edge.
 * `northBearing` is the site north bearing in radians, plan-up to true north,
 * counterclockwise positive. An exact tie between two compass points goes to the
 * next point clockwise. The outline may wind either way; a zero-area outline is
 * treated as counterclockwise.
 */
export function outlineEdgeFacing(
  outline: readonly FacingEdge[],
  edgeId: string,
  northBearing = 0,
): CompassPoint | undefined {
  const index = outline.findIndex((edge) => edge.id === edgeId)
  if (index < 0) return undefined
  const along = subtract(outline[(index + 1) % outline.length]!.start, outline[index]!.start)
  const left = leftPerp(along)
  const runsClockwise = polygonArea(outline.map((edge) => edge.start)) < 0
  const outward = runsClockwise ? left : negate(left)
  const clockwiseFromNorth = QUARTER_TURN + northBearing - directionAngle(outward)
  const turns = Math.round(clockwiseFromNorth / COMPASS_POINT_SPAN)
  const wrapped = ((turns % COMPASS_POINTS.length) + COMPASS_POINTS.length) % COMPASS_POINTS.length
  return COMPASS_POINTS[wrapped]
}
