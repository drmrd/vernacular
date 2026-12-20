import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Point, Roof, RoofEdgeKind } from '../../../core'
import {
  at,
  blockWalls,
  GROUND_FLOOR_ID,
  groundFloor,
  projectOf,
  ringOfWalls,
  twoStoryBlock,
  upperFloor,
  UPPER_FLOOR_ID,
} from '../../../core/roof/sides-against-walls-test-support'
import { armRoofTool, mountRoofTool } from './roof-tool-test-support'

export { GROUND_FLOOR_ID, UPPER_FLOOR_ID, twoStoryBlock }

// The invented block has its outer faces on x = 0..8000 and y = 0..6000, on both stories.
const BLOCK_EAST_MM = 8000
const WING_EAST_MM = 12_000
const WING_NORTH_MM = 4000
const OPEN_WEST_MM = 14_000
const OPEN_EAST_MM = 18_000
const OPEN_SOUTH_MM = 1000
const OPEN_NORTH_MM = 4000
const BAY_BACK_WEST_MM = 400
const BAY_FRONT_WEST_MM = 1000
const BAY_FRONT_EAST_MM = 2200
const BAY_BACK_EAST_MM = 2800
const BAY_FRONT_MM = -600
const WALL_MIDDLE_MM = 100
const NEIGHBOR_WEST_CENTER_MM = 12_100
const NEIGHBOR_EAST_CENTER_MM = 15_900
const BLOCK_NORTH_CENTER_MM = 5900
const WING_WEST_CENTER_MM = 8100
const WING_EAST_CENTER_MM = 11_900
const WING_NORTH_CENTER_MM = 3900

/** A rectangle east of the block whose west side runs along the east face of its upper wall. */
export const WING_CORNERS: readonly Point[] = [
  at(BLOCK_EAST_MM, 0),
  at(WING_EAST_MM, 0),
  at(WING_EAST_MM, WING_NORTH_MM),
  at(BLOCK_EAST_MM, WING_NORTH_MM),
]
/** A rectangle east of the block and far from every wall. */
export const OPEN_GROUND_CORNERS: readonly Point[] = [
  at(OPEN_WEST_MM, OPEN_SOUTH_MM),
  at(OPEN_EAST_MM, OPEN_SOUTH_MM),
  at(OPEN_EAST_MM, OPEN_NORTH_MM),
  at(OPEN_WEST_MM, OPEN_NORTH_MM),
]
/** The back, left, front, and right corners of a canted bay on the south face of the block. */
export const BAY_CORNERS: readonly Point[] = [
  at(BAY_BACK_WEST_MM, 0),
  at(BAY_FRONT_WEST_MM, BAY_FRONT_MM),
  at(BAY_FRONT_EAST_MM, BAY_FRONT_MM),
  at(BAY_BACK_EAST_MM, 0),
]
/** The kinds of the wing and bay sides, in the order of the corners above, when only the side along the wall is set. */
export const ONE_SIDE_AGAINST_THE_WALL: readonly RoofEdgeKind[] = [
  'eave',
  'eave',
  'eave',
  'abutting',
]
export const ALL_EAVES: readonly RoofEdgeKind[] = ['eave', 'eave', 'eave', 'eave']

/** The kind of the side that runs between two points, whichever way the roof winds, or undefined. */
export function kindOfSide(roof: Roof, from: Point, to: Point): RoofEdgeKind | undefined {
  const near = (a: Point, b: Point): boolean => Math.hypot(a.x - b.x, a.y - b.y) < 1
  return roof.outline.find((edge, index) => {
    const next = roof.outline[(index + 1) % roof.outline.length]!.start
    return (near(edge.start, from) && near(next, to)) || (near(edge.start, to) && near(next, from))
  })?.kind
}

/** The kinds of the sides between each corner and the next, the last side closing the outline. */
export function kindsAlong(roof: Roof, corners: readonly Point[]): (RoofEdgeKind | undefined)[] {
  return corners.map((corner, index) =>
    kindOfSide(roof, corner, corners[(index + 1) % corners.length]!),
  )
}

/** The Roof tool armed over the project, on its ground floor, with snapping off so presses land where they are aimed. */
export async function mountRoofToolOver(project = twoStoryBlock()) {
  const mounted = mountRoofTool({ project, activeFloorId: GROUND_FLOOR_ID })
  await armRoofTool()
  mounted.turnSnappingOff()
  return { ...mounted, roofs: () => mounted.roofsOn(GROUND_FLOOR_ID) }
}

export type MountedRoofTool = Awaited<ReturnType<typeof mountRoofToolOver>>

export async function chooseShape(name: 'Rectangle' | 'Corners'): Promise<void> {
  const group = screen.getByRole('radiogroup', { name: 'Shape' })
  await userEvent.click(within(group).getByRole('radio', { name }))
  // The clicked radio keeps focus, and a focused radio owns the arrow keys it roves with.
  act(() => (document.activeElement as HTMLElement).blur())
}

/** Two presses at opposite corners of the rectangle through `corners`. */
export function drawRectangle({ pressAt }: MountedRoofTool, corners: readonly Point[]): void {
  pressAt(corners[0]!)
  pressAt(corners[2]!)
}

/** One press at each corner and one more on the first, which closes the outline. */
export function drawByCorners({ pressAt }: MountedRoofTool, corners: readonly Point[]): void {
  for (const corner of corners) pressAt(corner)
  pressAt(corners[0]!)
}

const NEIGHBOR_WALLS: readonly Point[] = [
  at(NEIGHBOR_WEST_CENTER_MM, WALL_MIDDLE_MM),
  at(NEIGHBOR_EAST_CENTER_MM, WALL_MIDDLE_MM),
  at(NEIGHBOR_EAST_CENTER_MM, BLOCK_NORTH_CENTER_MM),
  at(NEIGHBOR_WEST_CENTER_MM, BLOCK_NORTH_CENTER_MM),
]

/** The block with a second block of the same size 4000 mm east of it on the upper story only. */
export function blockWithNeighborUpstairs() {
  return projectOf(
    groundFloor(blockWalls('ground')),
    upperFloor([...blockWalls('upper'), ...ringOfWalls('neighbor', NEIGHBOR_WALLS)]),
  )
}

const WING_WALLS: readonly Point[] = [
  at(WING_WEST_CENTER_MM, WALL_MIDDLE_MM),
  at(WING_EAST_CENTER_MM, WALL_MIDDLE_MM),
  at(WING_EAST_CENTER_MM, WING_NORTH_CENTER_MM),
  at(WING_WEST_CENTER_MM, WING_NORTH_CENTER_MM),
]

/** A wing room alone on the ground floor, 8000..12000 by 0..4000, under an empty upper story. */
export function wingRoomAlone() {
  return projectOf(groundFloor(ringOfWalls('wing', WING_WALLS)), upperFloor())
}

/** The same wing room beside the block of the upper story, whose east face is the wing's west side. */
export function wingBesideUpperBlock() {
  return projectOf(groundFloor(ringOfWalls('wing', WING_WALLS)), upperFloor(blockWalls('upper')))
}
