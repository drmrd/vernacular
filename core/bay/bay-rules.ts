import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { pathLength, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Floor, Wall } from '../model/types'
import { frontLength, sideAngles } from './bay-facets'
import { BAY_MESSAGES } from './bay-messages'
import { checkBaySpan } from './bay-span'

const MIN_WIDTH_MM = 600
const MIN_DEPTH_MM = 150
const MIN_FRONT_MM = 300
const MIN_SIDE_ANGLE_DEGREES = 15
const MAX_SIDE_ANGLE_DEGREES = 89

/** A rule on the sizes of a bay, whatever wall it stands on. */
export interface BaySizeRule {
  readonly message: string
  /** How far the bay falls short of the rule. 0 or less means that the bay keeps it. */
  readonly shortfall: (bay: Bay) => number
}

function sideAngleRule(side: 'start' | 'end'): BaySizeRule {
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

/** The size rules in the order in which a bay is told of them. */
export const BAY_SIZE_RULES: readonly BaySizeRule[] = [
  { message: BAY_MESSAGES.widthTooSmall, shortfall: (bay) => MIN_WIDTH_MM - bay.width },
  { message: BAY_MESSAGES.depthTooSmall, shortfall: (bay) => MIN_DEPTH_MM - bay.depth },
  sideAngleRule('start'),
  sideAngleRule('end'),
  {
    message: BAY_MESSAGES.frontTooShort,
    shortfall: (bay) => MIN_FRONT_MM - LENGTH_TOLERANCE_MM - frontLength(bay),
  },
]

type HostWall = Pick<Wall, 'start' | 'end' | 'thickness'>

/** Whether both ends of the bay keep one wall thickness from the ends of the wall. */
function liesOnWall(bay: Bay, hostWall: HostWall): boolean {
  const reach = bay.width / 2 + hostWall.thickness - LENGTH_TOLERANCE_MM
  return bay.position >= reach && bay.position <= pathLength(wallPath(hostWall)) - reach
}

function brokenSizeRule(bay: Bay): string | undefined {
  return BAY_SIZE_RULES.find(({ shortfall }) => !(shortfall(bay) <= 0))?.message
}

/** The message of the first size rule that the bay breaks on its wall, or undefined for none. */
export function checkBaySize(bay: Bay, hostWall: HostWall): string | undefined {
  const broken = brokenSizeRule(bay)
  if (broken !== undefined) return broken
  return liesOnWall(bay, hostWall) ? undefined : BAY_MESSAGES.notOnTheWall
}

/** The message of the first rule that the bay breaks on its floor, its sizes and windows aside. */
export function checkBayStretch(bay: Bay, floor: Floor): string | undefined {
  const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
  if (hostWall === undefined) return BAY_MESSAGES.hostWallMissing
  return liesOnWall(bay, hostWall) ? checkBaySpan(bay, floor) : BAY_MESSAGES.notOnTheWall
}

/** The message of the first rule that the bay breaks on its floor, its windows aside. */
export function checkBayPlace(bay: Bay, floor: Floor): string | undefined {
  return brokenSizeRule(bay) ?? checkBayStretch(bay, floor)
}
