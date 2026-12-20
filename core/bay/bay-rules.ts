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

function isSideAngleInRange(angle: number | undefined): boolean {
  return angle !== undefined && angle >= MIN_SIDE_ANGLE_DEGREES && angle <= MAX_SIDE_ANGLE_DEGREES
}

function areSideAnglesInRange(bay: Bay): boolean {
  const angles = sideAngles(bay)
  return (
    angles === undefined || (isSideAngleInRange(angles.start) && isSideAngleInRange(angles.end))
  )
}

type HostWall = Pick<Wall, 'start' | 'end' | 'thickness'>

/** Whether both ends of the bay keep one wall thickness from the ends of the wall. */
function liesOnWall(bay: Bay, hostWall: HostWall): boolean {
  const reach = bay.width / 2 + hostWall.thickness - LENGTH_TOLERANCE_MM
  return bay.position >= reach && bay.position <= pathLength(wallPath(hostWall)) - reach
}

/** The message of the first size rule that the bay breaks on its wall, or undefined for none. */
export function checkBaySize(bay: Bay, hostWall: HostWall): string | undefined {
  if (!(bay.width >= MIN_WIDTH_MM)) return BAY_MESSAGES.widthTooSmall
  if (!(bay.depth >= MIN_DEPTH_MM)) return BAY_MESSAGES.depthTooSmall
  if (!areSideAnglesInRange(bay)) return BAY_MESSAGES.sideAngleOutOfRange
  if (!(frontLength(bay) >= MIN_FRONT_MM - LENGTH_TOLERANCE_MM)) return BAY_MESSAGES.frontTooShort
  if (!liesOnWall(bay, hostWall)) return BAY_MESSAGES.notOnTheWall
  return undefined
}

/** The message of the first rule that the bay breaks on its floor, its windows aside. */
export function checkBayPlace(bay: Bay, floor: Floor): string | undefined {
  const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
  if (hostWall === undefined) return BAY_MESSAGES.hostWallMissing
  return checkBaySize(bay, hostWall) ?? checkBaySpan(bay, floor)
}
