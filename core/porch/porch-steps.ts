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
import { flightCheekWalls, halfTreadWidth, type PorchCheekWall } from './porch-cheek-walls'
import { solidDeckEdge } from './porch-deck'
import { MAXIMUM_RISER_HEIGHT_MM } from './porch-dimensions'
import { flightFrame, flightStrip, type DepthRange, type FlightFrame } from './porch-flight-frame'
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
   * The plan drawing reads the first and last corners as the deck-side width of its treads.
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
  /** The wall on the start side, then the one on the end side. Empty for a flight with none. */
  cheekWalls: PorchCheekWall[]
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

/** What the treads of one flight share. */
interface TreadRun {
  treadCount: number
  treadDepth: number
  riserHeight: number
  deckTop: number
  /** How far the treads reach to each side of the middle of the flight. */
  halfWidth: number
  slabSize: PorchTreadSlabSize | undefined
}

/** The treads of a flight, from the one below the deck down to the foot. */
function treadsBetween(run: TreadRun, frame: FlightFrame): PorchTread[] {
  const { treadDepth, halfWidth, slabSize } = run
  const cornersOver = (depths: DepthRange): Point[] =>
    flightStrip(frame, { start: -halfWidth, end: halfWidth }, depths)
  return Array.from({ length: run.treadCount }, (_, index): PorchTread => {
    const depths = { near: index * treadDepth, far: (index + 1) * treadDepth }
    const top = run.deckTop - (index + 1) * run.riserHeight
    const tread = { corners: cornersOver(depths), top }
    if (slabSize === undefined) return tread
    return { ...tread, slab: slabOfTread({ ...depths, top }, slabSize, cornersOver) }
  })
}

function flightOnEdge(flight: PorchSteps, frame: FlightFrame, levels: PorchLevels): PorchFlight {
  const rise = levels.deckTop - levels.grade
  const riserCount = flightRiserCount(levels)
  const riserHeight = riserCount > 0 ? rise / riserCount : 0
  const material = porchMaterialFor(flight.material)
  const treadCount = treadCountFor(riserCount)
  const walls = material.takesCheekWalls && treadCount > 0 ? flight.cheekWalls : undefined
  const treadRun: TreadRun = {
    treadCount,
    treadDepth: flight.treadDepth,
    riserHeight,
    deckTop: levels.deckTop,
    halfWidth: halfTreadWidth(flight, walls),
    slabSize: material.treadSlab,
  }
  return {
    stepsId: flight.id,
    edgeId: flight.edgeId,
    riserCount,
    riserHeight,
    bottom: levels.grade,
    treads: treadsBetween(treadRun, frame),
    material: material.id,
    cheekWalls: walls
      ? flightCheekWalls({ ...flight, walls, treadCount, riserHeight, levels }, frame)
      : [],
  }
}

/** One flight for each of the porch's steps, in order. */
export function porchFlights(porch: Porch, levels: PorchLevels): PorchFlight[] {
  const deckEdge = solidDeckEdge(porch, levels)
  return porch.steps.flatMap((flight) => {
    const index = porch.outline.findIndex((edge) => edge.id === flight.edgeId)
    const edge = porch.outline[index]
    const deckCorner = deckEdge[index]
    // checkedPorch refuses a flight on an unknown edge.
    if (edge === undefined || deckCorner === undefined) return []
    const side = [edge.start, nextOf(porch.outline, index, edge).start] as const
    const deckSide = [deckCorner, nextOf(deckEdge, index, deckCorner)] as const
    return [flightOnEdge(flight, flightFrame(flight, side, deckSide), levels)]
  })
}
