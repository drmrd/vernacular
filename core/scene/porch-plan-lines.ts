import type { PlanContext, PlanPrimitive } from '../elements/plan-primitive'
import { leftPerp, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PorchFlight } from '../porch/porch-steps'
import type { PorchSceneNode } from './porch-scene-node'
import { roofPlanPrimitives } from './roof-plan-primitives'

/** How far back from the tip the arrowhead's barbs sit, as a fraction of the flight's length. */
const ARROWHEAD_BACK_FRACTION = 0.2
/** How far to each side of the shaft the arrowhead's barbs sit, as a fraction of the flight's width. */
const ARROWHEAD_SIDE_FRACTION = 0.15

function midpointOf(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/** A polyline stroked as an outline below the walls. */
function outlinePolyline(points: readonly Point[]): PlanPrimitive {
  return { shape: 'polyline', points, layer: 'belowWalls', style: { stroke: 'outline' } }
}

/** One polyline for each run of the porch's railing. */
export function porchRailingPrimitives(node: PorchSceneNode): readonly PlanPrimitive[] {
  return node.railings.map((run) => outlinePolyline([run.from, run.to]))
}

function treadPrimitives(flight: PorchFlight): PlanPrimitive[] {
  return flight.treads.map((tread) => ({
    shape: 'polygon',
    points: tread.corners,
    layer: 'belowWalls',
    style: { stroke: 'outline' },
  }))
}

interface FlightSpan {
  /** The middle of the outer edge of the lowest tread. */
  tail: Point
  /** The middle of the deck edge. */
  tip: Point
  width: number
}

function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function flightSpan(flight: PorchFlight): FlightSpan | undefined {
  const [deckLeft, , , deckRight] = flight.treads[0]?.corners ?? []
  const [, outerLeft, outerRight] = flight.treads[flight.treads.length - 1]?.corners ?? []
  if (!deckLeft || !deckRight || !outerLeft || !outerRight) return undefined
  return {
    tail: midpointOf(outerLeft, outerRight),
    tip: midpointOf(deckLeft, deckRight),
    width: distanceBetween(deckLeft, deckRight),
  }
}

/** The arrow of a flight, up to the deck: its shaft, then its arrowhead. */
function arrowPrimitives(flight: PorchFlight): PlanPrimitive[] {
  const span = flightSpan(flight)
  if (span === undefined) return []
  const { tail, tip } = span
  const toTip = unit(subtract(tip, tail))
  const base = shift(tip, toTip, -ARROWHEAD_BACK_FRACTION * distanceBetween(tail, tip))
  const side = leftPerp(toTip)
  const sideOffset = ARROWHEAD_SIDE_FRACTION * span.width
  return [
    outlinePolyline([tail, tip]),
    outlinePolyline([shift(base, side, sideOffset), tip, shift(base, side, -sideOffset)]),
  ]
}

/** The treads of each flight of the porch's steps, each followed by its arrow up to the deck. */
export function porchStepPrimitives(node: PorchSceneNode): readonly PlanPrimitive[] {
  return node.flights.flatMap((flight) => [...treadPrimitives(flight), ...arrowPrimitives(flight)])
}

/** The hidden lines of the porch's roof. */
export function porchRoofPrimitives(
  node: PorchSceneNode,
  context: PlanContext,
): readonly PlanPrimitive[] {
  return node.roof ? roofPlanPrimitives(node.roof, context) : []
}
