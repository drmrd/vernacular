import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import {
  multiBentEaveRoofArbitrary,
  nearStraightEaveRoofArbitrary,
} from './roof-arbitraries-test-support'
import { roofBody, type RoofPoint } from './roof-body'
import { roofFaces, type RoofFace } from './roof-faces'
import { roofLines, type RoofLine } from './roof-lines'
import { sampleRoof } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const BENT_EAVE_SEED = 20261205
const NEAR_STRAIGHT_RUNS = 3000
const MULTI_BEND_RUNS = 1500
/** Corners this close to a neighbor's boundary count as touching it; corner snapping can leave a few thousandths. */
const TOUCHING_DISTANCE_MM = 0.01

/** Six near-straight eave bends and two gables; two faces meet along a 5,446 mm crease. */
const MULTI_BEND_ROOF = sampleRoof(undefined, {
  id: 'roof-multi-bend',
  pitch: 0.0800235265739403,
  overhang: 8,
  rakeOverhang: 10,
  plateHeight: 2518,
  outline: [
    { id: 'edge-0', start: { x: 6684.091146263962, y: 0 }, kind: 'eave' },
    { id: 'edge-0-second', start: { x: 2262.0540383152224, y: 3162.73655268124 }, kind: 'eave' },
    { id: 'edge-1', start: { x: -2159.9877386406733, y: 6325.4665772958 }, kind: 'gable' },
    { id: 'edge-2', start: { x: -4797.706154539329, y: 4653.932756955104 }, kind: 'eave' },
    { id: 'edge-2-second', start: { x: -3396.8153999373626, y: -862.6033542517326 }, kind: 'eave' },
    { id: 'edge-3', start: { x: -1995.9162022661835, y: -6379.137321385676 }, kind: 'gable' },
    { id: 'edge-4', start: { x: 2288.2706981142246, y: -6280.19837773586 }, kind: 'eave' },
  ],
})

const STEEP_ROOF = sampleRoof(undefined, {
  id: 'roof-steep',
  pitch: 4.324406730685484,
  overhang: 1163,
  rakeOverhang: 0,
  plateHeight: 3739,
  outline: [
    { id: 'edge-0', start: { x: 9025.36370265379, y: 0 }, kind: 'eave' },
    { id: 'edge-1', start: { x: 7823.74948681624, y: 4499.57041646457 }, kind: 'eave' },
    { id: 'edge-2', start: { x: 1725.9729132133168, y: 8858.792664242374 }, kind: 'eave' },
    { id: 'edge-2-second', start: { x: 5375.66676440783, y: 4429.39506030031 }, kind: 'eave' },
  ],
})

function facesOf(roof: Roof): RoofFace[] {
  return roofFaces(roofBody(roof, FLOOR))
}

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const run = { x: to.x - from.x, y: to.y - from.y }
  const along =
    ((point.x - from.x) * run.x + (point.y - from.y) * run.y) / (run.x ** 2 + run.y ** 2)
  const clamped = Math.min(1, Math.max(0, along))
  return distance(point, { x: from.x + clamped * run.x, y: from.y + clamped * run.y })
}

function liesOnBoundary(point: Point, face: RoofFace): boolean {
  return face.corners.some(
    (corner, index) =>
      distanceToSegment(point, corner, face.corners[(index + 1) % face.corners.length] ?? corner) <=
      TOUCHING_DISTANCE_MM,
  )
}

function distanceInSpace(first: RoofPoint, second: RoofPoint): number {
  return Math.hypot(first.x - second.x, first.y - second.y, first.height - second.height)
}

function hasCornerAt(point: RoofPoint, face: RoofFace): boolean {
  return face.corners.some((corner) => distanceInSpace(point, corner) <= LENGTH_TOLERANCE_MM)
}

/** The corners of one face that sit on another face's boundary but are not a corner of it. */
function cornersMissingFromNeighbors(roof: Roof) {
  const faces = facesOf(roof)

  return faces.flatMap((face) =>
    face.corners.flatMap((corner) =>
      faces
        .filter((other) => other !== face && liesOnBoundary(corner, other))
        .filter((other) => !hasCornerAt(corner, other))
        .map((other) => ({ face: face.edgeId, corner, missingFrom: other.edgeId })),
    ),
  )
}

describe('roofFaces along a crease two faces share', () => {
  it('gives both faces of a multi-bend roof the same corners along their long crease', () => {
    expect(cornersMissingFromNeighbors(MULTI_BEND_ROOF)).toEqual([])
  })

  it('gives both faces of a steep roof the same height at their shared corner', () => {
    expect(cornersMissingFromNeighbors(STEEP_ROOF)).toEqual([])
  })

  describe.each([
    ['a near-straight corner between two eaves', nearStraightEaveRoofArbitrary, NEAR_STRAIGHT_RUNS],
    ['several near-straight corners along the eaves', multiBentEaveRoofArbitrary, MULTI_BEND_RUNS],
  ])('at %s', (_label, arbitrary, runs) => {
    it('puts every corner a neighbor touches at the same position in space', () => {
      const options = { numRuns: runs, seed: BENT_EAVE_SEED }

      fc.assert(
        fc.property(arbitrary, (roof) => {
          expect(cornersMissingFromNeighbors(roof)).toEqual([])
        }),
        options,
      )
    })
  })
})

function overlapAlong(first: RoofLine, second: RoofLine): number {
  const run = { x: first.to.x - first.from.x, y: first.to.y - first.from.y }
  const length = Math.hypot(run.x, run.y)
  const position = (point: Point) =>
    ((point.x - first.from.x) * run.x + (point.y - first.from.y) * run.y) / length
  const [low, high] = [position(second.from), position(second.to)].sort((a, b) => a - b)

  return Math.min(length, high ?? 0) - Math.max(0, low ?? 0)
}

function distanceToLineThrough(point: Point, line: RoofLine): number {
  const run = { x: line.to.x - line.from.x, y: line.to.y - line.from.y }
  const across = (point.x - line.from.x) * run.y - (point.y - line.from.y) * run.x

  return Math.abs(across) / Math.hypot(run.x, run.y)
}

function isOnSameLine(first: RoofLine, second: RoofLine): boolean {
  return [second.from, second.to].every(
    (end) => distanceToLineThrough(end, first) <= TOUCHING_DISTANCE_MM,
  )
}

function overlappingPairs(lines: readonly RoofLine[]) {
  return lines.flatMap((first, index) =>
    lines
      .slice(index + 1)
      .filter(
        (second) =>
          (isOnSameLine(first, second) || isOnSameLine(second, first)) &&
          overlapAlong(first, second) > LENGTH_TOLERANCE_MM,
      )
      .map((second) => ({ first, second })),
  )
}

describe('roofLines along a crease two faces share', () => {
  it('lists the long crease of a multi-bend roof once, with no line laid over another', () => {
    const lines = roofLines(roofBody(MULTI_BEND_ROOF, FLOOR))

    expect(overlappingPairs(lines)).toEqual([])
  })
})
