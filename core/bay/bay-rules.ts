import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { pathLength, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Floor, Wall } from '../model/types'
import { bayForm, frontLength, frontSkew, sideAngles } from './bay-facets'
import { BAY_MESSAGES, type BayMessage } from './bay-messages'
import { checkBaySpan } from './bay-span'
import { BAY_VALUE_RULES, isPositive, valueRule, type BayRule } from './bay-value-rules'

const MIN_WIDTH_MM = 600
const MIN_DEPTH_MM = 150
const MIN_FRONT_MM = 300
const MIN_SIDE_ANGLE_DEGREES = 15
const MAX_SIDE_ANGLE_DEGREES = 89
const SQUARE_SIDE_ANGLE_DEGREES = 90
const MAX_FRONT_SKEW_DEGREES = 30
const MIN_FRONT_CORNER_TURN_DEGREES = 15
export const MIN_BOW_SEGMENTS = 3
export const MAX_BOW_SEGMENTS = 9

function shortfallOfDepth(depth: number): number {
  return Number.isFinite(depth) ? MIN_DEPTH_MM - depth : Infinity
}

/** How far the shallower side falls short. A bow has one depth, whatever its record holds. */
function depthShortfall(bay: Bay): number {
  const endDepth = bayForm(bay) === 'bow' ? bay.depth : (bay.endDepth ?? bay.depth)
  return Math.max(shortfallOfDepth(bay.depth), shortfallOfDepth(endDepth))
}

function sideAngleRule(side: 'start' | 'end'): BayRule {
  return {
    message: BAY_MESSAGES.sideAngleOutOfRange,
    shortfall: (bay) => {
      const angles = sideAngles(bay)
      if (angles === undefined) return 0
      const angle = angles[side]
      if (angle === undefined) return Infinity
      return Math.max(MIN_SIDE_ANGLE_DEGREES - angle, angle - MAX_SIDE_ANGLE_DEGREES)
    },
  }
}

/** A rule that only a bow can break. */
function bowRule(message: BayMessage, shortfall: (bay: Bay) => number): BayRule {
  return { message, shortfall: (bay) => (bayForm(bay) === 'bow' ? shortfall(bay) : 0) }
}

/** A rule that only a canted bay or a box can break. A bow has no front between two sides. */
function sidedBayRule(message: BayMessage, shortfall: (bay: Bay) => number): BayRule {
  return { message, shortfall: (bay) => (bayForm(bay) === 'bow' ? 0 : shortfall(bay)) }
}

/**
 * A rule on the angle of the front. While the sides cross, no such angle tells how close the bay is
 * to a repair, so the shortfall is Infinity: a change to a bay that was crossed already is never
 * worse, and a bay that newly crosses is told first that its front is too short.
 */
function frontAngleRule(message: BayMessage, shortfall: (bay: Bay) => number): BayRule {
  return sidedBayRule(message, (bay) => (frontLength(bay) < 0 ? Infinity : shortfall(bay)))
}

/** The degrees by which the side that turns less turns at its front corner. */
function leastFrontCornerTurn(bay: Bay): number {
  const angles = sideAngles(bay)
  const skew = frontSkew(bay)
  return Math.min(
    (angles?.start ?? SQUARE_SIDE_ANGLE_DEGREES) - skew,
    (angles?.end ?? SQUARE_SIDE_ANGLE_DEGREES) + skew,
  )
}

/** The rules on what shapes the facets, in the order in which a bay is told of them. */
const BAY_SIZE_RULES: readonly BayRule[] = [
  { message: BAY_MESSAGES.widthTooSmall, shortfall: (bay) => MIN_WIDTH_MM - bay.width },
  { message: BAY_MESSAGES.depthTooSmall, shortfall: depthShortfall },
  sideAngleRule('start'),
  sideAngleRule('end'),
  sidedBayRule(
    BAY_MESSAGES.frontTooShort,
    (bay) => MIN_FRONT_MM - LENGTH_TOLERANCE_MM - frontLength(bay),
  ),
  frontAngleRule(
    BAY_MESSAGES.frontTooSkewed,
    (bay) => Math.abs(frontSkew(bay)) - MAX_FRONT_SKEW_DEGREES,
  ),
  frontAngleRule(
    BAY_MESSAGES.frontCornerTooFlat,
    (bay) => MIN_FRONT_CORNER_TURN_DEGREES - leastFrontCornerTurn(bay),
  ),
  bowRule(BAY_MESSAGES.segmentsOutOfRange, ({ segments }) =>
    segments === undefined
      ? Infinity
      : Math.max(MIN_BOW_SEGMENTS - segments, segments - MAX_BOW_SEGMENTS),
  ),
  bowRule(BAY_MESSAGES.segmentsNotWhole, ({ segments }) =>
    Number.isInteger(segments) ? 0 : Infinity,
  ),
  bowRule(BAY_MESSAGES.bowTooDeep, (bay) => bay.depth - bay.width / 2),
  valueRule(BAY_MESSAGES.wallThicknessNotPositive, (bay) => bay.wallThickness, isPositive),
]

type HostWall = Pick<Wall, 'start' | 'end' | 'thickness'>

/** Whether both ends of the bay keep one wall thickness from the ends of the wall. */
function liesOnWall(bay: Bay, hostWall: HostWall): boolean {
  const reach = bay.width / 2 + hostWall.thickness - LENGTH_TOLERANCE_MM
  return bay.position >= reach && bay.position <= pathLength(wallPath(hostWall)) - reach
}

/** Every rule on the bay itself, whatever wall it stands on. Its facet windows are aside. */
export const BAY_RULES: readonly BayRule[] = [...BAY_SIZE_RULES, ...BAY_VALUE_RULES]

function firstBroken(rules: readonly BayRule[], bay: Bay): BayMessage | undefined {
  return rules.find(({ shortfall }) => !(shortfall(bay) <= 0))?.message
}

/** The message of the first size rule that the bay breaks on its wall, or undefined for none. */
export function checkBaySize(bay: Bay, hostWall: HostWall): BayMessage | undefined {
  const broken = firstBroken(BAY_SIZE_RULES, bay)
  if (broken !== undefined) return broken
  return liesOnWall(bay, hostWall) ? undefined : BAY_MESSAGES.notOnTheWall
}

/** The message of the first rule that the bay breaks on its floor, its sizes and windows aside. */
export function checkBayStretch(bay: Bay, floor: Floor): BayMessage | undefined {
  const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
  if (hostWall === undefined) return BAY_MESSAGES.hostWallMissing
  return liesOnWall(bay, hostWall) ? checkBaySpan(bay, floor) : BAY_MESSAGES.notOnTheWall
}

/** The message when an oriel stands on the lowest floor of the project, or undefined for none. */
export function checkBaySupport(
  bay: Bay,
  floor: Floor,
  floors: readonly Floor[],
): BayMessage | undefined {
  const isLowest = floors.every((other) => other.elevation >= floor.elevation)
  return bay.support === 'bracket' && isLowest ? BAY_MESSAGES.orielOnTheLowestFloor : undefined
}

/** The message of the first rule that the bay breaks on its floor, its windows aside. */
export function checkBayPlace(bay: Bay, floor: Floor): BayMessage | undefined {
  return firstBroken(BAY_RULES, bay) ?? checkBayStretch(bay, floor)
}
