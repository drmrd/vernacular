import { nextOf } from '../geometry/convex-loop-rules'
import { midpoint } from '../geometry/point'
import { countToCover, snapPointToDerivedGrid } from '../geometry/tolerance'
import { leftNormal, negate, shift, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { porchMaterialFor, type PorchMaterialId } from '../registries/porch-materials'
import { MAXIMUM_RISER_HEIGHT_MM } from './porch-dimensions'
import type { PorchLevels } from './porch-levels'

/** One tread of a flight of porch steps. */
export interface PorchTread {
  /**
   * Four corners, counterclockwise: the deck-side (near) corner on the edge-start side, the far
   * corner on that same side, the far corner on the edge-end side, then the near corner on that side.
   * The plan drawing reads the first and last corners as the deck-side width of a flight.
   */
  corners: Point[]
  top: number
}

/** One flight of porch steps: a solid block from the grade up to the deck, cut into treads. */
export interface PorchFlight {
  stepsId: string
  edgeId: string
  riserCount: number
  riserHeight: number
  /** The bottom of the solid block: the grade. */
  bottom: number
  treads: PorchTread[]
  /** The material the flight resolves to. Always one this build knows. */
  material: PorchMaterialId
}

interface FlightFrame {
  /** The point of the edge at the middle of the flight. */
  center: Point
  /** Unit vector from the edge start toward its end. */
  along: Point
  /** Unit vector pointing away from the porch. */
  outward: Point
}

function flightFrame(flight: PorchSteps, edge: PorchEdge, end: Point): FlightFrame {
  const along = unit(subtract(end, edge.start))
  return {
    center: shift(edge.start, along, flight.position),
    along,
    outward: negate(leftNormal(edge.start, end)),
  }
}

/** The tread between `near` and `far` millimeters out from the edge, counterclockwise. */
function treadCorners(
  frame: FlightFrame,
  width: number,
  depths: { near: number; far: number },
): Point[] {
  const { center, along, outward } = frame
  const at = (side: number, depth: number): Point =>
    snapPointToDerivedGrid(shift(shift(center, along, (side * width) / 2), outward, depth))
  return [at(-1, depths.near), at(-1, depths.far), at(1, depths.far), at(1, depths.near)]
}

/** The middle of the outer edge of the lowest tread, or undefined for a flight with no tread. */
export function flightFoot(flight: PorchFlight): Point | undefined {
  const [, outerLeft, outerRight] = flight.treads.at(-1)?.corners ?? []
  return outerLeft && outerRight ? midpoint(outerLeft, outerRight) : undefined
}

/** How many risers a flight needs from the grade up to the deck. */
function flightRiserCount(levels: PorchLevels): number {
  return Math.max(0, countToCover(levels.deckTop - levels.grade, MAXIMUM_RISER_HEIGHT_MM))
}

/** How many treads a flight with this many risers has: one fewer. */
function treadCountFor(riserCount: number): number {
  return Math.max(0, riserCount - 1)
}

/** How many treads a flight from the grade up to the deck has: one fewer than its risers. */
export function flightTreadCount(levels: PorchLevels): number {
  return treadCountFor(flightRiserCount(levels))
}

function flightOnEdge(flight: PorchSteps, frame: FlightFrame, levels: PorchLevels): PorchFlight {
  const rise = levels.deckTop - levels.grade
  const riserCount = flightRiserCount(levels)
  const riserHeight = riserCount > 0 ? rise / riserCount : 0
  const treads = Array.from({ length: treadCountFor(riserCount) }, (_, index) => ({
    corners: treadCorners(frame, flight.width, {
      near: index * flight.treadDepth,
      far: (index + 1) * flight.treadDepth,
    }),
    top: levels.deckTop - (index + 1) * riserHeight,
  }))
  return {
    stepsId: flight.id,
    edgeId: flight.edgeId,
    riserCount,
    riserHeight,
    bottom: levels.grade,
    treads,
    material: porchMaterialFor(flight.material).id,
  }
}

/** One flight for each of the porch's steps, in order. */
export function porchFlights(porch: Porch, levels: PorchLevels): PorchFlight[] {
  return porch.steps.flatMap((flight) => {
    const index = porch.outline.findIndex((edge) => edge.id === flight.edgeId)
    const edge = porch.outline[index]
    if (edge === undefined) return [] // checkedPorch refuses a flight on an unknown edge
    const end = nextOf(porch.outline, index, edge).start
    return [flightOnEdge(flight, flightFrame(flight, edge, end), levels)]
  })
}
