import type { Point } from '../model/types'
import { polygonArea } from './polygon'
import { directionAngle, leftNormal, negate, shift } from './vector'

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

/** The unit vector that points out of the outline from the edge at `index`. */
function outwardFrom(outline: readonly FacingEdge[], index: number): Point {
  const left = leftNormal(outline[index]!.start, outline[(index + 1) % outline.length]!.start)
  const runsClockwise = polygonArea(outline.map((edge) => edge.start)) < 0
  return runsClockwise ? left : negate(left)
}

function compassPointOf(direction: Point, northBearing: number): CompassPoint | undefined {
  const clockwiseFromNorth = QUARTER_TURN + northBearing - directionAngle(direction)
  const turns = Math.round(clockwiseFromNorth / COMPASS_POINT_SPAN)
  const wrapped = ((turns % COMPASS_POINTS.length) + COMPASS_POINTS.length) % COMPASS_POINTS.length
  return COMPASS_POINTS[wrapped]
}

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
  return compassPointOf(outwardFrom(outline, index), northBearing)
}

/**
 * The compass point of the outline that the corner at the start of an edge is on: halfway between
 * the sides that the two edges meeting there face. It reads `northBearing` and the winding as
 * `outlineEdgeFacing` does.
 */
export function outlineCornerFacing(
  outline: readonly FacingEdge[],
  edgeId: string,
  northBearing = 0,
): CompassPoint | undefined {
  const index = outline.findIndex((edge) => edge.id === edgeId)
  if (index < 0) return undefined
  const previous = (index + outline.length - 1) % outline.length
  const outward = shift(outwardFrom(outline, previous), outwardFrom(outline, index), 1)
  return compassPointOf(outward, northBearing)
}
