import { toDegrees } from '../environment/angle-units'
import { ANGLE_TOLERANCE_RAD, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { pathLength, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Floor, Wall } from '../model/types'
import {
  bayForm,
  centerlineDepths,
  frontCornerTurns,
  frontLength,
  frontSkew,
  sideAngles,
} from './bay-facets'
import { BAY_MESSAGES, type BayMessage } from './bay-messages'
import { leftSideEnd, type BaySideEnd } from './bay-side-ends'
import { checkBaySpan } from './bay-span'
import {
  BAY_VALUE_RULES,
  isPositive,
  messageOfRule,
  valueRule,
  type BayRule,
} from './bay-value-rules'

const MIN_WIDTH_MM = 600
const MIN_DEPTH_MM = 150
const MIN_FRONT_MM = 300
const MIN_SIDE_ANGLE_DEGREES = 15
const MAX_SIDE_ANGLE_DEGREES = 89
const MAX_FRONT_SKEW_DEGREES = 30
const MIN_FRONT_CORNER_TURN_DEGREES = 15
export const MIN_BOW_SEGMENTS = 3
export const MAX_BOW_SEGMENTS = 9

function depthShortfall(bay: Bay, side: BaySideEnd): number {
  const depth = centerlineDepths(bay)[side]
  return Number.isFinite(depth) ? MIN_DEPTH_MM - LENGTH_TOLERANCE_MM - depth : Infinity
}

/**
 * A depth typed for the whole bay moves both sides, so it can be deep enough and still leave one
 * side too shallow. The bay is then told which side that is.
 */
function shallowSideMessage(bay: Bay, side: BaySideEnd): BayMessage {
  const otherSide = side === 'start' ? 'end' : 'start'
  if (depthShortfall(bay, otherSide) > 0) return BAY_MESSAGES.depthTooSmall
  return side === leftSideEnd(bay)
    ? BAY_MESSAGES.leftSideTooShallow
    : BAY_MESSAGES.rightSideTooShallow
}

function depthRule(side: BaySideEnd): BayRule {
  return {
    message: (bay) => shallowSideMessage(bay, side),
    shortfall: (bay) => depthShortfall(bay, side),
  }
}

function sideAngleRule(side: BaySideEnd): BayRule {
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
 * worse, and a bay that newly crosses is told first that its front is too short. A bay at the limit
 * is not refused for the rounding noise of its angles.
 */
function frontAngleRule(message: BayMessage, shortfall: (bay: Bay) => number): BayRule {
  return sidedBayRule(message, (bay) =>
    frontLength(bay) < 0 ? Infinity : shortfall(bay) - toDegrees(ANGLE_TOLERANCE_RAD),
  )
}

/**
 * The rules on what shapes the facets, in the order in which a bay is told of them. The angles come
 * before the depths, because an angle typed at a wall face can change the stored depths too.
 */
const BAY_SIZE_RULES: readonly BayRule[] = [
  { message: BAY_MESSAGES.widthTooSmall, shortfall: (bay) => MIN_WIDTH_MM - bay.width },
  sideAngleRule('start'),
  sideAngleRule('end'),
  depthRule('start'),
  depthRule('end'),
  sidedBayRule(
    BAY_MESSAGES.frontTooShort,
    (bay) => MIN_FRONT_MM - LENGTH_TOLERANCE_MM - frontLength(bay),
  ),
  frontAngleRule(
    BAY_MESSAGES.frontTooSkewed,
    (bay) => Math.abs(frontSkew(bay)) - MAX_FRONT_SKEW_DEGREES,
  ),
  frontAngleRule(BAY_MESSAGES.frontCornerTooFlat, (bay) => {
    const { start, end } = frontCornerTurns(bay)
    return MIN_FRONT_CORNER_TURN_DEGREES - Math.min(start, end)
  }),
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
  const broken = rules.find(({ shortfall }) => !(shortfall(bay) <= 0))
  return broken === undefined ? undefined : messageOfRule(broken, bay)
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
