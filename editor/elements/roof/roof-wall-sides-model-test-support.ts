import type { Point, Project, Roof, RoofEdgeKind } from '../../../core'
import {
  at,
  GROUND_FLOOR_ID,
  roofOver,
  twoStoryBlock,
} from '../../../core/roof/sides-against-walls-test-support'

// The invented block has its outer faces on x = 0..8000 and y = 0..6000, on both stories.
const BLOCK_EAST_MM = 8000
const WING_EAST_MM = 12_000
const WING_NORTH_MM = 4000
const BAY_BACK_WEST_MM = 400
const BAY_FRONT_WEST_MM = 1000
const BAY_FRONT_EAST_MM = 2200
const BAY_BACK_EAST_MM = 2800
const BAY_FRONT_MM = -600
const HOUSE_EAST_MM = 4000
const HOUSE_SHOULDER_MM = 2000
const HOUSE_RIDGE_MM = 2500

export const LAST_EAVE_REASON = 'A roof needs at least one eave'

/** A rectangle east of the block whose west side runs along the east face of its upper wall. */
export const WING_CORNERS: readonly Point[] = [
  at(BLOCK_EAST_MM, 0),
  at(WING_EAST_MM, 0),
  at(WING_EAST_MM, WING_NORTH_MM),
  at(BLOCK_EAST_MM, WING_NORTH_MM),
]

/** The back, left, front, and right corners of a canted bay on the south face of the block. */
export const BAY_CORNERS: readonly Point[] = [
  at(BAY_BACK_WEST_MM, 0),
  at(BAY_FRONT_WEST_MM, BAY_FRONT_MM),
  at(BAY_FRONT_EAST_MM, BAY_FRONT_MM),
  at(BAY_BACK_EAST_MM, 0),
]

/** A house-shaped outline whose two upper sides both face north. */
export const HOUSE_CORNERS: readonly Point[] = [
  at(0, 0),
  at(HOUSE_EAST_MM, 0),
  at(HOUSE_EAST_MM, HOUSE_SHOULDER_MM),
  at(HOUSE_EAST_MM / 2, HOUSE_RIDGE_MM),
  at(0, HOUSE_SHOULDER_MM),
]

/** The corners with the given kind on the side that starts at each one. */
export function roofOfKinds(corners: readonly Point[], kinds: readonly RoofEdgeKind[]): Roof {
  const roof = roofOver(corners)
  return { ...roof, outline: roof.outline.map((edge, index) => ({ ...edge, kind: kinds[index]! })) }
}

/** The two-story block with the roof on its ground floor. */
export function projectWithRoof(roof: Roof, northBearing?: number): Project {
  const project = twoStoryBlock()
  return {
    ...project,
    floors: project.floors.map((floor) =>
      floor.id === GROUND_FLOOR_ID ? { ...floor, roofs: [roof] } : floor,
    ),
    ...(northBearing === undefined ? {} : { site: { northBearing } }),
  }
}
