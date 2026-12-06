import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { eavePlaneHeightAt, eavePlanes, roofBody, roofFootprint } from './roof-body'
import { roofFaces, type RoofFace } from './roof-faces'
import {
  multiBentEaveRoofArbitrary,
  nearStraightEaveRoofArbitrary,
  roofArbitrary,
} from './roof-arbitraries-test-support'
import { expectWellShapedFace, planArea } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const RUNS = 200
const NEAR_STRAIGHT_RUNS = 3000
const MULTI_BEND_RUNS = 1500
const BENT_EAVE_SEED = 20261205
const AREA_RELATIVE_TOLERANCE = 1e-6
const HEIGHT_TOLERANCE_MM = 0.05

function facesOf(roof: Roof): RoofFace[] {
  return roofFaces(roofBody(roof, FLOOR))
}

function expectFacesCoverFootprint(roof: Roof): void {
  const footprint = planArea(roofFootprint(roof))
  const total = facesOf(roof).reduce((sum, { corners }) => sum + planArea(corners), 0)

  expect(Math.abs(total - footprint)).toBeLessThanOrEqual(footprint * AREA_RELATIVE_TOLERANCE)
}

function expectEveryFaceWellShaped(roof: Roof): void {
  for (const { corners } of facesOf(roof)) expectWellShapedFace(corners)
}

describe('roofFaces over random roofs', () => {
  it('covers the footprint exactly once', () => {
    fc.assert(fc.property(roofArbitrary, expectFacesCoverFootprint), { numRuns: RUNS })
  })

  it('puts every face corner on the lowest eave plane, so neighbors agree', () => {
    fc.assert(
      fc.property(roofArbitrary, (roof) => {
        const body = roofBody(roof, FLOOR)
        const planes = eavePlanes(roof)

        for (const { corners } of roofFaces(body)) {
          for (const corner of corners) {
            const lowest = Math.min(
              ...planes.map((plane) => eavePlaneHeightAt(body, plane, corner)),
            )
            expect(Math.abs(corner.height - lowest)).toBeLessThanOrEqual(HEIGHT_TOLERANCE_MM)
          }
        }
      }),
      { numRuns: RUNS },
    )
  })

  it('gives every face a counterclockwise convex shape with no needlessly short edge', () => {
    fc.assert(fc.property(roofArbitrary, expectEveryFaceWellShaped), { numRuns: RUNS })
  })
})

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const run = { x: to.x - from.x, y: to.y - from.y }
  const lengthSquared = run.x * run.x + run.y * run.y
  const along = ((point.x - from.x) * run.x + (point.y - from.y) * run.y) / lengthSquared
  const clamped = Math.min(1, Math.max(0, along))
  return distance(point, { x: from.x + clamped * run.x, y: from.y + clamped * run.y })
}

function liesOnBoundary(point: Point, face: RoofFace): boolean {
  return face.corners.some(
    (corner, index) =>
      distanceToSegment(point, corner, face.corners[(index + 1) % face.corners.length] ?? corner) <=
      LENGTH_TOLERANCE_MM,
  )
}

function hasCornerAt(point: Point, face: RoofFace): boolean {
  return face.corners.some((corner) => distance(point, corner) <= LENGTH_TOLERANCE_MM)
}

function expectNeighborsShareCorners(roof: Roof): void {
  const faces = facesOf(roof)

  const touching = faces.flatMap((face) =>
    face.corners.flatMap((corner) =>
      faces
        .filter((other) => other !== face && liesOnBoundary(corner, other))
        .map((other) => ({ corner, other })),
    ),
  )

  for (const { corner, other } of touching) expect(hasCornerAt(corner, other)).toBe(true)
}

describe.each([
  {
    label: 'a near-straight corner between two eaves',
    arbitrary: nearStraightEaveRoofArbitrary,
    runs: NEAR_STRAIGHT_RUNS,
  },
  {
    label: 'several near-straight corners along the eaves',
    arbitrary: multiBentEaveRoofArbitrary,
    runs: MULTI_BEND_RUNS,
  },
])('roofFaces at $label', ({ arbitrary, runs }) => {
  const options = { numRuns: runs, seed: BENT_EAVE_SEED }

  it('covers the footprint exactly once', () => {
    fc.assert(fc.property(arbitrary, expectFacesCoverFootprint), options)
  })

  it('gives every face a counterclockwise convex shape with no needlessly short edge', () => {
    fc.assert(fc.property(arbitrary, expectEveryFaceWellShaped), options)
  })

  it('shares every corner with each neighbor face whose boundary it touches', () => {
    fc.assert(fc.property(arbitrary, expectNeighborsShareCorners), options)
  })
})
