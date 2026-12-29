import type { Bay, Point, Porch } from '../../../core'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import { normalizedSides, porchAgainstTheFrontWall } from './porch-steps-test-support'
import { FRONT_FACE_MM } from './porch-tool-test-support'

const PORCH_WEST_MM = 1000
const PORCH_EAST_MM = 4000
const EAST_OF_BAY_WEST_MM = 6400
const EAST_OF_BAY_EAST_MM = 7600
const PORCH_SOUTH_MM = -2500
const BAY_POSITION_MM = 5200
const SHALLOW_BAY_DEPTH_MM = 600
const DEEP_BAY_DEPTH_MM = 1500
const JUST_OUTSIDE_MM = 20

/** On the front wall of the invented story, east of the porch. */
function bayEastOfThePorch(depth: number): Bay {
  const onTheFrontWall = { hostWallId: 'wall-0', side: 'negative' as const }
  return sampleBoxBay({ ...onTheFrontWall, position: BAY_POSITION_MM, depth })
}

/**
 * Its front is 700 mm from the wall line. It leaves the places 600 to 1200 of the east side free,
 * measured from the south end of that side.
 */
export const SHALLOW_BAY = bayEastOfThePorch(SHALLOW_BAY_DEPTH_MM)

/** Leaves no place on the east side. */
export const DEEP_BAY = bayEastOfThePorch(DEEP_BAY_DEPTH_MM)

/** The one place on the east side nearest to the wall that the shallow bay leaves free. */
export const FREE_PLACE_BESIDE_THE_SHALLOW_BAY_MM = 1200

function porchBetween(west: number, east: number): Porch {
  return porchAgainstTheFrontWall([
    { x: west, y: FRONT_FACE_MM },
    { x: east, y: FRONT_FACE_MM },
    { x: east, y: PORCH_SOUTH_MM },
    { x: west, y: PORCH_SOUTH_MM },
  ])
}

/** A porch with no flight, 3 m in front and 2.4 m along each side. */
export const porchWestOfTheBay = (): Porch => porchBetween(PORCH_WEST_MM, PORCH_EAST_MM)

/**
 * A porch with no flight whose front holds only one flight's width, so its sides are longest, and
 * the west one is the first of the two.
 */
export const narrowPorchEastOfTheBay = (): Porch =>
  porchBetween(EAST_OF_BAY_WEST_MM, EAST_OF_BAY_EAST_MM)

/** Outside the east side near the wall, where the steps of the ghost would run into either bay. */
export const BY_THE_BAY: Point = { x: PORCH_EAST_MM + JUST_OUTSIDE_MM, y: -400 }

/** Outside the middle of the east side. */
export const AT_THE_EAST_SIDE: Point = { x: PORCH_EAST_MM + JUST_OUTSIDE_MM, y: -1300 }

/** Far from every side of the porch. */
export const FAR_FROM_THE_PORCH: Point = { x: PORCH_EAST_MM, y: -9000 }

/** The middle of the east side of the narrow porch. */
export const EAST_MIDDLE_OF_THE_NARROW_PORCH: Point = { x: EAST_OF_BAY_EAST_MM, y: -1300 }

export const SOUTH_SIDE: readonly [Point, Point] = [
  { x: PORCH_WEST_MM, y: PORCH_SOUTH_MM },
  { x: PORCH_EAST_MM, y: PORCH_SOUTH_MM },
]
export const EAST_SIDE: readonly [Point, Point] = [
  { x: PORCH_EAST_MM, y: PORCH_SOUTH_MM },
  { x: PORCH_EAST_MM, y: FRONT_FACE_MM },
]
export const WEST_SIDE: readonly [Point, Point] = [
  { x: PORCH_WEST_MM, y: PORCH_SOUTH_MM },
  { x: PORCH_WEST_MM, y: FRONT_FACE_MM },
]

/** The marks of the porch west of the bay when its east side has no room. */
export const SIDES_BUT_THE_EAST = normalizedSides([SOUTH_SIDE, WEST_SIDE])

/** The id of the side of the porch that runs along the line x = `x`. */
function sideAlong(porch: Porch, x: number): string {
  const side = porch.outline.find((edge, index) => {
    const end = porch.outline[(index + 1) % porch.outline.length]!.start
    return Math.round(edge.start.x) === x && Math.round(end.x) === x
  })
  if (side === undefined) throw new Error(`The porch has no side along x = ${x}`)
  return side.id
}

export const eastSideOf = (porch: Porch): string => sideAlong(porch, PORCH_EAST_MM)

export const eastSideOfTheNarrowPorch = (porch: Porch): string =>
  sideAlong(porch, EAST_OF_BAY_EAST_MM)

/** The porch with only its east side open, the others against the house. */
export function openToTheEastOnly(porch: Porch): Porch {
  const east = eastSideOf(porch)
  const outline = porch.outline.map((edge) =>
    edge.id === east ? edge : { ...edge, kind: 'attached' as const },
  )
  return { ...porch, outline }
}
