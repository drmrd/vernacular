import { nextOf } from '../geometry/convex-loop-rules'
import { midpoint } from '../geometry/point'
import { countToCover } from '../geometry/tolerance'
import type { Porch, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import {
  porchMaterialFor,
  type PorchMaterialId,
  type PorchTreadSlabSize,
} from '../registries/porch-materials'
import { MAXIMUM_RISER_HEIGHT_MM } from './porch-dimensions'
import { flightFrame, pointInFlight, type FlightFrame } from './porch-flight-frame'
import type { PorchLevels } from './porch-levels'

/** The slab of one tread, and the base it lies on. */
export interface PorchTreadSlab {
  /** In the order of `PorchTread.corners`: from the riser above, or the deck edge, to the nosing. */
  corners: Point[]
  bottom: number
  /** The base under the slab, in the same order. Its far edge is the face of the riser. */
  base: Point[]
}

/** One tread of a flight of porch steps. */
export interface PorchTread {
  /**
   * Four corners, counterclockwise: the deck-side (near) corner on the edge-start side, the far
   * corner on that same side, the far corner on the edge-end side, then the near corner on that side.
   * The plan drawing reads the first and last corners as the deck-side width of a flight.
   */
  corners: Point[]
  top: number
  /** Present on a tread laid as a slab. */
  slab?: PorchTreadSlab
}

/** One flight of porch steps, from the grade up to the deck. `flightBlocks` gives its blocks. */
export interface PorchFlight {
  stepsId: string
  edgeId: string
  riserCount: number
  riserHeight: number
  /** The grade, where the lowest blocks of the flight end. */
  bottom: number
  treads: PorchTread[]
  /** The material the flight resolves to. Always one this build knows. */
  material: PorchMaterialId
}

/** Millimeters out from the edge. */
interface DepthRange {
  near: number
  far: number
}

/** The part of a flight between two depths over its whole width, counterclockwise. */
function stripCorners(frame: FlightFrame, width: number, { near, far }: DepthRange): Point[] {
  const at = (side: number, depth: number): Point => pointInFlight(frame, (side * width) / 2, depth)
  return [at(-1, near), at(-1, far), at(1, far), at(1, near)]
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

/** The slab of a tread and its base. Both start at the riser above, or at the deck edge. */
function slabOfTread(
  tread: DepthRange & { top: number },
  size: PorchTreadSlabSize,
  cornersOver: (depths: DepthRange) => Point[],
): PorchTreadSlab {
  const { far, top } = tread
  const nosing = Math.min(size.nosing, (far - tread.near) / 2)
  const near = tread.near === 0 ? 0 : tread.near - nosing
  return {
    corners: cornersOver({ near, far }),
    bottom: top - size.thickness,
    base: cornersOver({ near, far: far - nosing }),
  }
}

function flightOnEdge(flight: PorchSteps, frame: FlightFrame, levels: PorchLevels): PorchFlight {
  const rise = levels.deckTop - levels.grade
  const riserCount = flightRiserCount(levels)
  const riserHeight = riserCount > 0 ? rise / riserCount : 0
  const material = porchMaterialFor(flight.material)
  const { treadSlab } = material
  const cornersOver = (depths: DepthRange): Point[] => stripCorners(frame, flight.width, depths)
  const treads = Array.from({ length: treadCountFor(riserCount) }, (_, index): PorchTread => {
    const depths = { near: index * flight.treadDepth, far: (index + 1) * flight.treadDepth }
    const top = levels.deckTop - (index + 1) * riserHeight
    const tread = { corners: cornersOver(depths), top }
    if (treadSlab === undefined) return tread
    return { ...tread, slab: slabOfTread({ ...depths, top }, treadSlab, cornersOver) }
  })
  return {
    stepsId: flight.id,
    edgeId: flight.edgeId,
    riserCount,
    riserHeight,
    bottom: levels.grade,
    treads,
    material: material.id,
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
