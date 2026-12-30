import type { PlanContext, PlanPrimitive } from '../elements/plan-primitive'
import { distance, midpoint } from '../geometry/point'
import { leftPerp, shift, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import { flightFoot, type PorchFlight } from '../porch/porch-steps'
import type { PorchSceneNode } from './porch-scene-node'
import { roofPlanPrimitives } from './roof-plan-primitives'

/** How far back from the tip the arrowhead's barbs sit, as a fraction of the flight's length. */
const ARROWHEAD_BACK_FRACTION = 0.2
/** How far to each side of the shaft the arrowhead's barbs sit, as a fraction of the width of its treads. */
const ARROWHEAD_SIDE_FRACTION = 0.15

/** A polyline stroked as an outline below the walls. */
function outlinePolyline(points: readonly Point[]): PlanPrimitive {
  return { shape: 'polyline', points, layer: 'belowWalls', style: { stroke: 'outline' } }
}

/** A polygon stroked as an outline below the walls. */
function outlinePolygon(points: readonly Point[]): PlanPrimitive {
  return { shape: 'polygon', points, layer: 'belowWalls', style: { stroke: 'outline' } }
}

/** A polyline dashed as a hidden line below the walls. */
function hiddenPolyline(points: readonly Point[]): PlanPrimitive {
  const style = { stroke: 'hiddenLine', dash: 'hidden' } as const
  return { shape: 'polyline', points, layer: 'belowWalls', style }
}

/** One polyline for each run of the porch's railing. */
export function porchRailingPrimitives(node: PorchSceneNode): readonly PlanPrimitive[] {
  return node.railings.map((run) => outlinePolyline([run.from, run.to]))
}

function treadPrimitives(flight: PorchFlight): PlanPrimitive[] {
  return flight.treads.map((tread) => outlinePolygon(tread.corners))
}

/** A hidden line for each riser face that stands back under the slab of its tread. */
function riserPrimitives(flight: PorchFlight): PlanPrimitive[] {
  return flight.treads.flatMap(({ slab }) => {
    const [, outerLeft, outerRight] = slab?.base ?? []
    return outerLeft && outerRight ? [hiddenPolyline([outerLeft, outerRight])] : []
  })
}

function cheekWallPrimitives(flight: PorchFlight): PlanPrimitive[] {
  return flight.cheekWalls.map((wall) => outlinePolygon(wall.footprint))
}

interface FlightSpan {
  /** The middle of the outer edge of the lowest tread. */
  tail: Point
  /** The middle of the deck edge. */
  tip: Point
  /** The width of the treads at the deck edge, between any cheek walls. */
  treadWidth: number
}

function flightSpan(flight: PorchFlight): FlightSpan | undefined {
  const [deckLeft, , , deckRight] = flight.treads[0]?.corners ?? []
  const tail = flightFoot(flight)
  if (!deckLeft || !deckRight || !tail) return undefined
  return {
    tail,
    tip: midpoint(deckLeft, deckRight),
    treadWidth: distance(deckLeft, deckRight),
  }
}

/** The arrow of a flight, up to the deck: its shaft, then its arrowhead. */
function arrowPrimitives(flight: PorchFlight): PlanPrimitive[] {
  const span = flightSpan(flight)
  if (span === undefined) return []
  const { tail, tip } = span
  const toTip = unit(subtract(tip, tail))
  const barbBase = shift(tip, toTip, -ARROWHEAD_BACK_FRACTION * distance(tail, tip))
  const side = leftPerp(toTip)
  const sideOffset = ARROWHEAD_SIDE_FRACTION * span.treadWidth
  return [
    outlinePolyline([tail, tip]),
    outlinePolyline([shift(barbBase, side, sideOffset), tip, shift(barbBase, side, -sideOffset)]),
  ]
}

/**
 * The treads of one flight, their riser lines, its cheek walls, then its arrow up to the deck.
 * Nothing for a flight with no tread.
 */
export function porchFlightPrimitives(flight: PorchFlight): PlanPrimitive[] {
  return [
    ...treadPrimitives(flight),
    ...riserPrimitives(flight),
    ...cheekWallPrimitives(flight),
    ...arrowPrimitives(flight),
  ]
}

/** The symbols of the flights of the porch's steps. */
export function porchStepPrimitives(node: PorchSceneNode): readonly PlanPrimitive[] {
  return node.flights.flatMap(porchFlightPrimitives)
}

/** The hidden lines of the porch's roof. */
export function porchRoofPrimitives(
  node: PorchSceneNode,
  context: PlanContext,
): readonly PlanPrimitive[] {
  return node.roof ? roofPlanPrimitives(node.roof, context) : []
}
