import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { roofFootprint } from './roof-body'
import { cornersMissingFromNeighbors, cornersOffOwnPlane, facesOf } from './roof-face-test-support'
import {
  multiBentEaveRoofArbitrary,
  nearStraightEaveRoofArbitrary,
  roofArbitrary,
} from './roof-arbitraries-test-support'
import { expectWellShapedFace, planArea } from './roof-samples-test-support'

const RUNS = 200
const CONVEX_SEED = 20261206
const SLOW_PROPERTY_TIMEOUT_MS = 20_000
const NEAR_STRAIGHT_RUNS = 3000
const MULTI_BEND_RUNS = 1500
const BENT_EAVE_SEED = 20261205
const AREA_RELATIVE_TOLERANCE = 1e-6

function expectFacesCoverFootprint(roof: Roof): void {
  const footprint = planArea(roofFootprint(roof))
  const total = facesOf(roof).reduce((sum, { corners }) => sum + planArea(corners), 0)

  expect(Math.abs(total - footprint)).toBeLessThanOrEqual(footprint * AREA_RELATIVE_TOLERANCE)
}

function expectEveryCornerOnItsOwnPlane(roof: Roof): void {
  expect(cornersOffOwnPlane(roof)).toEqual([])
}

function expectEveryFaceWellShaped(roof: Roof): void {
  for (const { corners } of facesOf(roof)) expectWellShapedFace(corners)
}

describe('roofFaces over random roofs', () => {
  const options = { numRuns: RUNS, seed: CONVEX_SEED }

  it('covers the footprint exactly once', () => {
    fc.assert(fc.property(roofArbitrary, expectFacesCoverFootprint), options)
  })

  it('keeps every face corner on the eave plane of its own face', () => {
    fc.assert(fc.property(roofArbitrary, expectEveryCornerOnItsOwnPlane), options)
  })

  it('gives every face a counterclockwise convex shape with no needlessly short edge', () => {
    fc.assert(fc.property(roofArbitrary, expectEveryFaceWellShaped), options)
  })
})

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

  it(
    'covers the footprint exactly once',
    () => {
      fc.assert(fc.property(arbitrary, expectFacesCoverFootprint), options)
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )

  it(
    'keeps every face corner on the eave plane of its own face',
    () => {
      fc.assert(fc.property(arbitrary, expectEveryCornerOnItsOwnPlane), options)
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )

  it(
    'gives every face a counterclockwise convex shape with no needlessly short edge',
    () => {
      fc.assert(fc.property(arbitrary, expectEveryFaceWellShaped), options)
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )

  it(
    'shares every corner with each neighbor face whose boundary it touches',
    () => {
      fc.assert(
        fc.property(arbitrary, (roof) => {
          expect(cornersMissingFromNeighbors(roof)).toEqual([])
        }),
        options,
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})
