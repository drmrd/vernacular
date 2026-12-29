import { clipToHalfPlanes, type HalfPlane } from '../geometry/convex-clip'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import { dot, leftPerp, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import type { HouseSolid } from './house-solids'
import { edgeEnd } from './porch-flight-span'
import { porchLevels, type PorchContext } from './porch-levels'
import { porchFlights, type PorchFlight } from './porch-steps'

/** The positions on an edge where the middle of a flight cannot stand, and what stands there. */
export interface SolidInterval {
  readonly start: number
  readonly end: number
  readonly solid: HouseSolid
}

/** Plan points measured from an edge: `x` along it from its start, `y` out from the porch. */
type ToEdge = (point: Point) => Point

/** A point of the top of a flight, in millimeters out from the edge and above the floor. */
interface TopPoint {
  readonly depth: number
  readonly height: number
}

/** The treads of a flight, or one of its cheek walls. */
interface FlightPart {
  /** Millimeters along the edge from the middle of the flight. */
  readonly start: number
  readonly end: number
  /** From the deck out to the foot. It never rises on the way. */
  readonly top: readonly TopPoint[]
}

function toEdge(outline: readonly PorchEdge[], edge: PorchEdge): ToEdge {
  const along = unit(subtract(edgeEnd(outline, edge), edge.start))
  const inward = leftPerp(along)
  return (point) => {
    const fromStart = subtract(point, edge.start)
    return { x: dot(fromStart, along), y: -dot(fromStart, inward) }
  }
}

/** The treads between the cheek walls, and the walls, as the views draw them. */
function partsOf(drawn: PorchFlight, position: number, measured: ToEdge): FlightPart[] {
  const partOver = (corners: readonly Point[], top: readonly TopPoint[]): FlightPart => {
    const along = corners.map((corner) => measured(corner).x - position)
    return { start: Math.min(...along), end: Math.max(...along), top }
  }
  const treads = partOver(
    drawn.treads.flatMap(({ corners }) => corners),
    drawn.treads.flatMap(({ corners, top }) =>
      corners.slice(0, 2).map((corner) => ({ depth: measured(corner).y, height: top })),
    ),
  )
  const walls = drawn.cheekWalls.map(({ footprint, startFace }) =>
    partOver(
      footprint,
      startFace.map((point) => ({ depth: measured(point).y, height: point.height })),
    ),
  )
  return [treads, ...walls]
}

/** The depths where the top is above the height: its points there, and where it falls below. */
function depthsAbove(top: readonly TopPoint[], height: number): number[] {
  return top.flatMap((point, index) => {
    if (point.height > height) return [point.depth]
    const before = top[index - 1] ?? point
    if (before.height <= height) return []
    const fallen = (before.height - height) / (before.height - point.height)
    return [before.depth + (point.depth - before.depth) * fallen]
  })
}

/** The strip of these depths, drawn in by the joining distance. No depths make an empty strip. */
function stripOver(depths: readonly number[]): HalfPlane[] {
  return [
    { normal: { x: 0, y: 1 }, offset: Math.min(...depths) + JOIN_DISTANCE_MM },
    { normal: { x: 0, y: -1 }, offset: JOIN_DISTANCE_MM - Math.max(...depths) },
  ]
}

/**
 * For each solid, the positions along the edge of the flight where one of its parts reaches into
 * the solid. The ends are exact: a flight at one of them stands flush with the solid. The outline
 * of the porch is wound counterclockwise.
 */
export function intervalsOfSolids(
  wound: Porch,
  flight: PorchSteps,
  context: PorchContext,
): SolidInterval[] {
  const { floor, gradeElevation, solids = [] } = context
  const aboveGrade = solids.filter(({ top }) => top > gradeElevation + JOIN_DISTANCE_MM)
  // porchFlights draws nothing for a flight on an unknown edge.
  const edge = wound.outline.find(({ id }) => id === flight.edgeId) as PorchEdge
  const parts = porchFlights({ ...wound, steps: [flight] }, porchLevels(wound, context)).flatMap(
    (drawn) => partsOf(drawn, flight.position, toEdge(wound.outline, edge)),
  )
  return aboveGrade.flatMap((solid) => {
    const underside = solid.bottom - floor.elevation + JOIN_DISTANCE_MM
    return parts.flatMap(({ start, end, top }) => {
      const footprint = solid.footprint.map(toEdge(wound.outline, edge))
      const inTheWay = clipToHalfPlanes(footprint, stripOver(depthsAbove(top, underside)))
      if (inTheWay.length === 0) return []
      const along = inTheWay.map(({ x }) => x)
      return [{ start: Math.min(...along) - end, end: Math.max(...along) - start, solid }]
    })
  })
}
