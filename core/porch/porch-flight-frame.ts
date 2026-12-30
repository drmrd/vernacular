import { snapPointToDerivedGrid } from '../geometry/tolerance'
import { leftNormal, negate, shift, subtract, unit } from '../geometry/vector'
import type { PorchSteps } from '../model/porch'
import type { Point } from '../model/types'

/** The start and the end of one side of an outline. */
export type OutlineSide = readonly [Point, Point]

export interface FlightFrame {
  /** The point of the edge at the middle of the flight. */
  center: Point
  /** Unit vector from the edge start toward its end. */
  along: Point
  /** Unit vector pointing away from the porch. */
  outward: Point
  /** The side of the solid deck at the edge, which can stand behind it. */
  deckSide: OutlineSide
}

/** Millimeters along the edge from the middle of the flight, negative toward the edge start. */
interface SideRange {
  start: number
  end: number
}

/** Millimeters out from the edge. */
export interface DepthRange {
  near: number
  far: number
}

export function flightFrame(
  flight: PorchSteps,
  [start, end]: OutlineSide,
  deckSide: OutlineSide,
): FlightFrame {
  const along = unit(subtract(end, start))
  return {
    center: shift(start, along, flight.position),
    along,
    outward: negate(leftNormal(start, end)),
    deckSide,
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

/** The part of a flight between two sides and two depths, counterclockwise. */
export function flightStrip(
  frame: FlightFrame,
  { start, end }: SideRange,
  { near, far }: DepthRange,
): Point[] {
  const at = (side: number, depth: number): Point => pointInFlight(frame, side, depth)
  return [at(start, near), at(start, far), at(end, far), at(end, near)]
}
