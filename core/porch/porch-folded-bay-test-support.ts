import { shift, subtract, unit } from '../geometry/vector'
import type { Porch, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { createPorch, type NewPorchEdge } from './create-porch'
import { SAMPLE_SUPPORTS } from './porch-inside-corner-samples-test-support'
import { woundStoredPorch } from './porch-winding'

const DECK_DROP_MM = 450
const PLATE_HEIGHT_MM = 2400
const ROOF = { pitch: 0.25, overhang: 300 }
const FLIGHT_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280
const MIDDLE_OF_A_BAY_PART_MM = 1500
const MIDDLE_OF_THE_EAST_FRONT_MM = 2000
const ON_THE_BAY_SIDE_MM = 1000

/**
 * A porch 10000 by 2400 along the south face (y = 0) of the example building, with an entry bay
 * from x = 3000 to 6000 that reaches 2000 further south. It runs counterclockwise.
 */
const EDGES: NewPorchEdge[] = [
  { id: 'west-front', start: { x: 0, y: -2400 } },
  { id: 'bay-west', start: { x: 3000, y: -2400 } },
  { id: 'bay-front', start: { x: 3000, y: -4400 } },
  { id: 'bay-east', start: { x: 6000, y: -4400 } },
  { id: 'east-front', start: { x: 6000, y: -2400 } },
  { id: 'east-end', start: { x: 10000, y: -2400 } },
  { id: 'wall', start: { x: 10000, y: 0 }, kind: 'attached' },
  { id: 'west-end', start: { x: 0, y: 0 } },
]

/** A flight 1200 wide on the edge, its center `position` from the start of the edge. */
export function bayFlight(edgeId: string, position: number): PorchSteps {
  const id = `${edgeId}-steps`
  return { id, edgeId, position, width: FLIGHT_WIDTH_MM, treadDepth: TREAD_DEPTH_MM }
}

/** One flight on each part of the front and one on the west side of the bay. */
export const FOUR_FLIGHTS: PorchSteps[] = [
  bayFlight('west-front', MIDDLE_OF_A_BAY_PART_MM),
  bayFlight('bay-front', MIDDLE_OF_A_BAY_PART_MM),
  bayFlight('east-front', MIDDLE_OF_THE_EAST_FRONT_MM),
  bayFlight('bay-west', ON_THE_BAY_SIDE_MM),
]

const FRONT_Y_MM = -2400
const BAY_FRONT_Y_MM = -4400

/** The y of the porch front on both sides of the bay and of the front of the bay. */
export interface FoldedBayLines {
  readonly front?: number
  readonly bayFront?: number
}

function edgesAt({
  front = FRONT_Y_MM,
  bayFront = BAY_FRONT_Y_MM,
}: FoldedBayLines): NewPorchEdge[] {
  const lines = new Map([
    [FRONT_Y_MM, front],
    [BAY_FRONT_Y_MM, bayFront],
  ])
  return EDGES.map((edge) => {
    const { x, y } = edge.start
    return { ...edge, start: { x, y: lines.get(y) ?? y } }
  })
}

export function foldedBayPorch(
  steps: PorchSteps[] = FOUR_FLIGHTS,
  lines: FoldedBayLines = {},
): Porch {
  return createPorch({
    id: 'porch-folded-bay',
    edges: edgesAt(lines),
    deckDrop: DECK_DROP_MM,
    plateHeight: PLATE_HEIGHT_MM,
    supports: SAMPLE_SUPPORTS,
    roof: ROOF,
    steps,
  })
}

export interface FlightPlace {
  readonly id: string
  readonly x: number
  readonly y: number
  readonly width: number
}

const whole = (value: number): number => Math.round(value) + 0

export function flightPlace(id: string, center: Point, width = FLIGHT_WIDTH_MM): FlightPlace {
  return { id, x: whole(center.x), y: whole(center.y), width }
}

const byId = (a: FlightPlace, b: FlightPlace): number => a.id.localeCompare(b.id)

/**
 * Where each flight's center lies in plan, in whole millimeters, ordered by id. Positions are
 * measured along the outline wound counterclockwise, as a resize gives them.
 */
export function flightPlaces(porch: Porch): FlightPlace[] {
  const { outline } = woundStoredPorch({ ...porch, steps: [] })
  return porch.steps
    .map((flight) => {
      const index = outline.findIndex((edge) => edge.id === flight.edgeId)
      const from = outline[index]?.start
      const to = outline[(index + 1) % outline.length]?.start
      if (from === undefined || to === undefined) throw new Error(`${flight.id} is on no edge`)
      const center = shift(from, unit(subtract(to, from)), flight.position)
      return flightPlace(flight.id, center, flight.width)
    })
    .sort(byId)
}
