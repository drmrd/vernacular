import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { roofFootprint } from './roof-body'
import { deckRoofArbitrary, twoPlaneRoofArbitrary } from './roof-arbitraries-test-support'
import { cornersMissingFromNeighbors, facesOf } from './roof-face-test-support'
import { planArea } from './roof-samples-test-support'

const RUNS = 200
const TWO_PLANE_SEED = 20261218
const AREA_RELATIVE_TOLERANCE = 1e-6

const options = { numRuns: RUNS, seed: TWO_PLANE_SEED }

function expectFacesCoverFootprint(roof: Roof): void {
  const footprint = planArea(roofFootprint(roof))
  const total = facesOf(roof).reduce((sum, { corners }) => sum + planArea(corners), 0)

  expect(Math.abs(total - footprint)).toBeLessThanOrEqual(footprint * AREA_RELATIVE_TOLERANCE)
}

describe('roofFaces over random two-plane roofs', () => {
  it('covers the footprint exactly once with the lower and upper faces together', () => {
    fc.assert(fc.property(twoPlaneRoofArbitrary, expectFacesCoverFootprint), options)
  })

  it('shares every corner with each neighbor face whose boundary it touches', () => {
    fc.assert(
      fc.property(twoPlaneRoofArbitrary, (roof) => {
        expect(cornersMissingFromNeighbors(roof)).toEqual([])
      }),
      options,
    )
  })
})

describe('roofFaces over random roofs with a deck', () => {
  it('covers the footprint exactly once with the lower faces and the deck together', () => {
    fc.assert(fc.property(deckRoofArbitrary, expectFacesCoverFootprint), options)
  })

  it('shares every corner with each neighbor face whose boundary it touches', () => {
    fc.assert(
      fc.property(deckRoofArbitrary, (roof) => {
        expect(cornersMissingFromNeighbors(roof)).toEqual([])
      }),
      options,
    )
  })
})
