import fc from 'fast-check'

import { distance, midpoint, pointBetween } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { crossProduct, dot, subtract } from '../geometry/vector'
import type { Point, Wall } from '../model/types'
import { at, deriveDrawing, drawnRings, wallOf } from './partition-end-test-support'
import { armsOfLength, type Line } from './wall-cut-test-support'
import { isPointFootprint, type WallFootprint } from './wall-footprint'

/** A wall that leaves the origin, `degrees` counterclockwise from the x axis. */
export interface StarArm {
  readonly thickness: number
  readonly degrees: number
}

const STAR_WALL_MM = 1500
const GRID_DEGREES = 15
const GRID_STEPS = 24
/** Neighbors at least this many grid steps apart are at least 30 degrees apart. */
const LEAST_STEPS_APART = 2
const STUD_MM = 75
const PARTITION_MM = 114
const BLOCK_MM = 150
const BRICK_MM = 300
const STONE_MM = 450
const THICKNESSES = [STUD_MM, PARTITION_MM, BLOCK_MM, BRICK_MM, STONE_MM]

const SAMPLE_STEP_MM = 10
/** A point counts only when the ground is open this far to each side of it along the face too. */
const SAMPLE_MARGIN_MM = 1
const BESIDE_MM = 0.1
const ON_LINE_MM = 0.5
/** A narrower end opens no mouth worth a check, and the one of a buried piece has no width. */
const LEAST_MOUTH_MM = 3

const starArm = armsOfLength(STAR_WALL_MM)

export function starWalls(arms: readonly StarArm[]): Wall[] {
  return arms.map(({ thickness, degrees }, index) => starArm(`arm-${index}`, thickness, degrees))
}

function farEnoughApart(arms: readonly { step: number }[]): boolean {
  const steps = arms.map(({ step }) => step).sort((one, other) => one - other)
  return steps.every((step, index) => {
    const next = steps[index + 1] ?? steps[0]! + GRID_STEPS
    return next - step >= LEAST_STEPS_APART
  })
}

/**
 * Two to five walls from one point, at least 30 degrees apart. They lie on a grid of 15 degrees,
 * turned as a whole, so that walls in line with each other come up often.
 */
export function starArbitrary(): fc.Arbitrary<StarArm[]> {
  const arm = fc.record({
    thickness: fc.constantFrom(...THICKNESSES),
    step: fc.integer({ min: 0, max: GRID_STEPS - 1 }),
  })
  const arms = fc
    .uniqueArray(arm, { minLength: 2, maxLength: 5, selector: ({ step }) => step })
    .filter(farEnoughApart)
  return fc
    .tuple(arms, fc.integer({ min: 0, max: GRID_DEGREES - 1 }))
    .map(([chosen, turn]) =>
      chosen.map(({ thickness, step }) => ({ thickness, degrees: step * GRID_DEGREES + turn })),
    )
}

const LEAST_STUB_MM = 30
const MOST_STUB_MM = 180
const MOST_ARMS = 5

/** A star with one arm split into a stub at the origin and a wall that goes on from it. */
export interface SplitStar {
  readonly arms: readonly StarArm[]
  /** Counts around the arms, so any number names one of them. */
  readonly splitArm: number
  readonly stubMm: number
  /** The stub keeps the thickness of its arm, and the wall that goes on takes this one. */
  readonly onwardThickness: number
}

export function splitStarWalls({ arms, splitArm, stubMm, onwardThickness }: SplitStar): Wall[] {
  return starWalls(arms).flatMap((whole, index) => {
    if (index !== splitArm % arms.length) return [whole]
    const joint = pointBetween(whole.start, whole.end, stubMm / STAR_WALL_MM)
    return [
      wallOf(`${whole.id}-stub`, [whole.start, joint], whole.thickness),
      wallOf(`${whole.id}-onward`, [joint, whole.end], onwardThickness),
    ]
  })
}

/** A short piece can lose more than its length to the walls at its ends, and a face runs backward. */
function hasBackwardFace(walls: readonly Wall[]): boolean {
  const { graph, footprints } = deriveDrawing(walls)
  return footprints.some(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) => {
    const { a, b } = graph.edges[edgeIndex]!
    const along = subtract(graph.vertices[b]!, graph.vertices[a]!)
    return dot(subtract(bPlus, aPlus), along) < 0 || dot(subtract(bMinus, aMinus), along) < 0
  })
}

/** Split stars whose faces all run along their walls. */
export function splitStarArbitrary(): fc.Arbitrary<SplitStar> {
  return fc
    .record({
      arms: starArbitrary(),
      splitArm: fc.nat({ max: MOST_ARMS - 1 }),
      stubMm: fc.integer({ min: LEAST_STUB_MM, max: MOST_STUB_MM }),
      onwardThickness: fc.constantFrom(...THICKNESSES),
    })
    .filter(
      ({ arms, splitArm, onwardThickness }) =>
        arms[splitArm % arms.length]!.thickness !== onwardThickness,
    )
    .filter((star) => !hasBackwardFace(splitStarWalls(star)))
}

/** Both long faces of every wall piece, each with the wall on its right. */
function facesOf(walls: readonly Wall[]): Line[] {
  return deriveDrawing(walls)
    .footprints.filter((footprint) => !isPointFootprint(footprint))
    .flatMap(({ aPlus, aMinus, bPlus, bMinus }): Line[] => [
      [aPlus, bPlus],
      [bMinus, aMinus],
    ])
}

/** Points along a face where no wall and no fill stands just outside it. */
function openPointsOf([start, end]: Line, rings: readonly (readonly Point[])[]): Point[] {
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  const along = at((end.x - start.x) / length, (end.y - start.y) / length)
  const beside = (distance: number, out: number): Point =>
    at(start.x + along.x * distance - along.y * out, start.y + along.y * distance + along.x * out)
  const open = (distance: number): boolean =>
    [-SAMPLE_MARGIN_MM, 0, SAMPLE_MARGIN_MM].every((shiftMm) => {
      const probe = beside(distance + shiftMm, BESIDE_MM)
      return !rings.some((ring) => pointInPolygon(probe, ring))
    })
  const count = Math.floor((length - 2 * SAMPLE_MARGIN_MM) / SAMPLE_STEP_MM) + 1
  return Array.from({ length: count }, (_, index) => SAMPLE_MARGIN_MM + index * SAMPLE_STEP_MM)
    .filter(open)
    .map((distance) => beside(distance, 0))
}

/** The points of the wall faces that have open ground beside them and lie on none of `lines`. */
export function openPointsOffTheLines(walls: readonly Wall[], lines: readonly Line[]): Point[] {
  const rings = drawnRings(walls)
  return facesOf(walls)
    .flatMap((face) => openPointsOf(face, rings))
    .filter((point) => !lines.some(([from, to]) => pointOnSegment(point, from, to, ON_LINE_MM)))
}

/** The end of a thinner wall with both corners on a face of the edge `edgeIndex`. */
export interface Mouth {
  readonly edgeIndex: number
  readonly middle: Point
}

/** One end of a wall piece, with the middle of its other end. */
interface PieceEnd {
  readonly edgeIndex: number
  readonly corners: Line
  readonly far: Point
}

function endsOf(footprints: readonly WallFootprint[]): PieceEnd[] {
  return footprints.flatMap(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) => [
    { edgeIndex, corners: [aPlus, aMinus] as const, far: midpoint(bPlus, bMinus) },
    { edgeIndex, corners: [bPlus, bMinus] as const, far: midpoint(aPlus, aMinus) },
  ])
}

/**
 * Whether a wall ends on `face` from outside the wall of that face, which has the corner `across`
 * on its other side. A wall can also run through a thicker one and end on its far face, and it
 * opens no mouth there.
 */
function endsFromOutside({ corners, far }: PieceEnd, [from, to]: Line, across: Point): boolean {
  const along = subtract(to, from)
  const sideOf = (point: Point): number => crossProduct(along, subtract(point, from))
  return (
    corners.every((corner) => pointOnSegment(corner, from, to, LENGTH_TOLERANCE_MM)) &&
    sideOf(far) * sideOf(across) < 0
  )
}

/** Every mouth in the faces of the wall pieces. */
export function mouthsOf(walls: readonly Wall[]): Mouth[] {
  const { footprints, thicknesses } = deriveDrawing(walls)
  const ends = endsOf(footprints)
  return footprints.flatMap(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) =>
    ends
      .filter((end) => thicknesses[end.edgeIndex]! < thicknesses[edgeIndex]!)
      .filter(({ corners }) => distance(...corners) > LEAST_MOUTH_MM)
      .filter(
        (end) =>
          endsFromOutside(end, [aPlus, bPlus], aMinus) ||
          endsFromOutside(end, [aMinus, bMinus], aPlus),
      )
      .map(({ corners }) => ({ edgeIndex, middle: midpoint(...corners) })),
  )
}

/** The mouths that a line of their own edge runs across; `linesByEdge` follows the graph. */
export function mouthsStrokedAcross(
  walls: readonly Wall[],
  linesByEdge: readonly (readonly Line[])[],
): Mouth[] {
  return mouthsOf(walls).filter(({ edgeIndex, middle }) =>
    linesByEdge[edgeIndex]!.some(([from, to]) =>
      pointOnSegment(middle, from, to, LENGTH_TOLERANCE_MM),
    ),
  )
}
