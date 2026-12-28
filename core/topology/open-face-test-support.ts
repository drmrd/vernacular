import fc from 'fast-check'

import { distance, midpoint } from '../geometry/point'
import { pointInPolygon } from '../geometry/polygon'
import { pointOnSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point, Wall } from '../model/types'
import { at, deriveDrawing, drawnRings } from './partition-end-test-support'
import { armsOfLength, type Line } from './wall-cut-test-support'
import { isPointFootprint } from './wall-footprint'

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

/** Every mouth in the faces of the wall pieces. */
export function mouthsOf(walls: readonly Wall[]): Mouth[] {
  const { graph, footprints } = deriveDrawing(walls)
  const thicknessOf = graph.edges.map(
    (edge) => walls.find((wall) => wall.id === edge.wallId)!.thickness,
  )
  const ends = footprints.flatMap(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) =>
    (
      [
        [aPlus, aMinus],
        [bPlus, bMinus],
      ] as Line[]
    ).map((corners) => ({ edgeIndex, corners })),
  )
  return footprints.flatMap(({ aPlus, aMinus, bPlus, bMinus }, edgeIndex) => {
    const faces: Line[] = [
      [aPlus, bPlus],
      [aMinus, bMinus],
    ]
    return ends
      .filter((end) => thicknessOf[end.edgeIndex]! < thicknessOf[edgeIndex]!)
      .filter(({ corners }) => distance(...corners) > LEAST_MOUTH_MM)
      .filter(({ corners }) =>
        faces.some(([from, to]) =>
          corners.every((corner) => pointOnSegment(corner, from, to, LENGTH_TOLERANCE_MM)),
        ),
      )
      .map(({ corners }) => ({ edgeIndex, middle: midpoint(...corners) }))
  })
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
