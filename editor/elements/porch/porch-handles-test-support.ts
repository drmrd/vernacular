import {
  createEmptyProject,
  createFloor,
  porchPlacement,
  withNewPorchSteps,
  type Point,
  type Porch,
  type Project,
  type Wall,
} from '../../../core'
import { GROUND_FLOOR_ID, lShapedWalls } from '../roof/roof-tool-test-support'
import { withOneFlight } from './porch-one-flight-test-support'
import { porchCorners } from './porch-tool-test-support'

/** The middle of the front porch's far edge, which is 2400 mm out from the wall. */
export const FAR_EDGE_HANDLE: Point = { x: 4000, y: -2500 }
/** The far edge 600 mm further out, which makes the front porch 3000 deep. */
export const FAR_EDGE_600_OUT: Point = { x: 4000, y: -3100 }
/** A point beyond the wall, where the far edge would turn the rectangle inside out. */
export const FAR_EDGE_PAST_THE_WALL: Point = { x: 4000, y: 500 }
/** The front porch with its far edge 3000 mm out from the wall, west to east and south to north. */
export const CORNERS_3000_DEEP: readonly Point[] = [
  { x: 1000, y: -3100 },
  { x: 1000, y: -100 },
  { x: 7000, y: -3100 },
  { x: 7000, y: -100 },
]

/** The corners of the porch in whole millimeters, ordered west to east and south to north. */
export function sortedCorners(porch: Porch): Point[] {
  return porchCorners(porch).sort((a, b) => a.x - b.x || a.y - b.y)
}

/** The element that holds the spoken sentence. A new one is spoken again, with the same words too. */
export function spokenSentence(): Element | null {
  return document.querySelector('.plan-overlay__live > span')
}

/** The middle of the west side of the notch porch. */
export const NOTCH_WEST_HANDLE: Point = { x: 4600, y: 4050 }
/** The face of the wing wall that the west side of the notch porch can be dragged onto. */
export const WING_FACE_X_MM = 4100

const NOTCH_CORNERS: readonly Point[] = [
  { x: 4600, y: 3100 },
  { x: 7000, y: 3100 },
  { x: 7000, y: 5000 },
  { x: 4600, y: 5000 },
]
const WEST_FLIGHT_POSITION_MM = 950

/** The edge of `porch` that starts at the point, in whole millimeters. */
export function edgeStartingAt(porch: Porch, start: Point) {
  const edge = porch.outline.find(
    (candidate) =>
      Math.round(candidate.start.x) === start.x && Math.round(candidate.start.y) === start.y,
  )
  if (edge === undefined) throw new Error(`No edge of the porch starts at ${start.x}, ${start.y}`)
  return edge
}

/**
 * A porch in the notch of the invented L-shaped story, against the north face of the wall at
 * y = 3000 and 500 mm east of the face of the wing wall: one flight on its far side and one more
 * on its west side, so dragging the west side onto the wing wall has a flight to drop.
 */
export function notchPorch(): Porch {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND_FLOOR_ID, walls: lShapedWalls() })]
  const placement = porchPlacement(project, GROUND_FLOOR_ID, NOTCH_CORNERS)
  if (!('porch' in placement)) throw new Error(`The notch porch was refused: ${placement.refusal}`)
  const porch = withOneFlight(placement.porch)
  const west = edgeStartingAt(porch, { x: 4600, y: 5000 })
  const steps = withNewPorchSteps(porch, {
    edgeId: west.id,
    position: WEST_FLIGHT_POSITION_MM,
  })
  if (steps === undefined) throw new Error('The west side of the notch porch has no room')
  return { ...porch, steps }
}

/** How far the porch of `notchPorchOnTheWingWall` stands west of `notchPorch`. */
const WEST_SHIFT_MM = 500

/** The middle of the far edge of the porch of `notchPorchOnTheWingWall`, which lies at y = 5000. */
export const NOTCH_FAR_EDGE_HANDLE: Point = { x: 5300, y: 5000 }
/** Where the start of the far edge of that porch lies, which the far edge has when it is at y = 5000. */
export const NOTCH_FAR_EDGE_START: Point = { x: 6500, y: 5000 }

/**
 * The porch of `notchPorch` moved 500 mm west, so that its west side lies on the face of the wing
 * wall. The west side stays open, as a move leaves an edge that holds a flight, and keeps its flight.
 */
export function notchPorchOnTheWingWall(): Porch {
  const porch = notchPorch()
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x - WEST_SHIFT_MM, y: edge.start.y },
    })),
  }
}

/** An invented project whose ground floor has the walls of the L-shaped story and the porch given. */
export function notchProjectWith(porch: Porch): Project {
  return projectWithPorchAt(porch, lShapedWalls())
}

/** An invented project whose ground floor has these walls and the porch given. */
export function projectWithPorchAt(porch: Porch, walls: Wall[]): Project {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [{ ...createFloor('Ground', { id: GROUND_FLOOR_ID, walls }), porches: [porch] }]
  return project
}
