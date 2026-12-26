import { snapPointToDerivedGrid } from '../geometry/tolerance'
import { leftNormal, negate, shift, subtract, unit } from '../geometry/vector'
import type { PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'

export interface FlightFrame {
  /** The point of the edge at the middle of the flight. */
  center: Point
  /** Unit vector from the edge start toward its end. */
  along: Point
  /** Unit vector pointing away from the porch. */
  outward: Point
}

export function flightFrame(flight: PorchSteps, edge: PorchEdge, end: Point): FlightFrame {
  const along = unit(subtract(end, edge.start))
  return {
    center: shift(edge.start, along, flight.position),
    along,
    outward: negate(leftNormal(edge.start, end)),
  }
}

/**
 * The point `side` millimeters along the edge from the middle of the flight, negative toward the
 * edge start, and `depth` millimeters out from the edge.
 */
export function pointInFlight(frame: FlightFrame, side: number, depth: number): Point {
  const { center, along, outward } = frame
  return snapPointToDerivedGrid(shift(shift(center, along, side), outward, depth))
}
