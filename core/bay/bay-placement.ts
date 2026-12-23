import { pathLength, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import { overlapsAnySpan } from '../model/opening-overlap'
import type { Floor, Opening, Wall } from '../model/types'
import { clampedOpeningPlacement } from '../topology/openings'
import { bayForm } from './bay-facets'
import { checkBaySize } from './bay-rules'
import { bowSegmentCount } from './bow-arc'

/** The lists of a floor that decide which of its bays are drawn, and where. */
export type BayFloor = Pick<Floor, 'walls' | 'openings' | 'bays'>

/** A bay that fits on its wall, at the place where it is drawn. */
export interface PlacedBay {
  readonly bay: Bay
  readonly hostWall: Wall
}

export interface BayPlacements {
  readonly placed: readonly PlacedBay[]
  /** The bays with no place on a wall of the floor, in the order of the record. */
  readonly setAsideBayIds: readonly string[]
}

/** The bay moved along its wall to the nearest place that keeps clear of both wall ends. */
function slidOntoWall(bay: Bay, wallLength: number, endClearance: number): Bay {
  const reach = bay.width / 2 + endClearance
  return { ...bay, position: Math.max(reach, Math.min(bay.position, wallLength - reach)) }
}

/** The openings of a wall where derivation draws them, each kept on the wall. */
export function drawnOpenings(hostWall: Wall, openings: readonly Opening[]): Opening[] {
  const wallLength = pathLength(wallPath(hostWall))
  return openings
    .filter((opening) => opening.hostWallId === hostWall.id)
    .map((opening) => ({
      ...opening,
      ...clampedOpeningPlacement(opening.position, opening.width, wallLength),
    }))
}

/** The bay moved along its host wall as far as keeps it clear of both ends; as it is with no wall. */
export function slidOntoHostWall(bay: Bay, floor: Pick<Floor, 'walls'>): Bay {
  const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
  return hostWall === undefined
    ? bay
    : slidOntoWall(bay, pathLength(wallPath(hostWall)), hostWall.thickness)
}

/** A bow that leaves out its facet count is drawn with the default count of its type. */
export function withDrawnCount(bay: Bay): Bay {
  return bayForm(bay) === 'bow' ? { ...bay, segments: bowSegmentCount(bay) } : bay
}

function placeOnWall(
  bay: Bay,
  floor: BayFloor,
  earlier: readonly PlacedBay[],
): PlacedBay | undefined {
  const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
  if (hostWall === undefined) return undefined
  const slid = slidOntoWall(bay, pathLength(wallPath(hostWall)), hostWall.thickness)
  const openings = drawnOpenings(hostWall, floor.openings)
  const isBlocked =
    checkBaySize(withDrawnCount(slid), hostWall) !== undefined ||
    overlapsAnySpan(slid, [...openings, ...earlier.map((placement) => placement.bay)])
  return isBlocked ? undefined : { bay: slid, hostWall }
}

/**
 * The place of each bay of a floor. A bay past the end of a shortened wall slides back onto it. One
 * that still does not fit, or that would stand on an opening or on an earlier bay, is set aside. So
 * is each bay that has the id of an earlier bay, whether or not that bay is drawn.
 */
export function placeBays(floor: BayFloor): BayPlacements {
  const placed: PlacedBay[] = []
  const setAsideBayIds: string[] = []
  const seenIds = new Set<string>()
  for (const bay of floor.bays ?? []) {
    const placement = seenIds.has(bay.id) ? undefined : placeOnWall(bay, floor, placed)
    seenIds.add(bay.id)
    if (placement === undefined) setAsideBayIds.push(bay.id)
    else placed.push(placement)
  }
  return { placed, setAsideBayIds }
}

/** The bays of a floor that are drawn, each with the position where it is drawn. */
export function drawnBays(floor: BayFloor): Bay[] {
  return placeBays(floor).placed.map((placement) => placement.bay)
}

/**
 * The floor with its openings and bays where derivation draws them, which is what a new or a moved
 * bay has to keep clear of. A bay that is set aside is left out.
 */
export function floorAsDrawn(floor: Floor): Floor {
  return {
    ...floor,
    openings: floor.walls.flatMap((wall) => drawnOpenings(wall, floor.openings)),
    bays: drawnBays(floor),
  }
}
