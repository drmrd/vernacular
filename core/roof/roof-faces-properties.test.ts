import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { eavePlaneHeightAt, eavePlanes, roofBody, roofFootprint } from './roof-body'
import { roofFaces } from './roof-faces'
import { roofArbitrary } from './roof-arbitraries-test-support'
import { expectWellShapedFace, planArea } from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const RUNS = 200
const AREA_RELATIVE_TOLERANCE = 1e-6
const HEIGHT_TOLERANCE_MM = 0.05

describe('roofFaces over random roofs', () => {
  it('covers the footprint exactly once', () => {
    fc.assert(
      fc.property(roofArbitrary, (roof) => {
        const footprint = planArea(roofFootprint(roof))
        const total = roofFaces(roofBody(roof, FLOOR)).reduce(
          (sum, { corners }) => sum + planArea(corners),
          0,
        )

        expect(Math.abs(total - footprint)).toBeLessThanOrEqual(footprint * AREA_RELATIVE_TOLERANCE)
      }),
      { numRuns: RUNS },
    )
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
    fc.assert(
      fc.property(roofArbitrary, (roof) => {
        for (const { corners } of roofFaces(roofBody(roof, FLOOR))) {
          expectWellShapedFace(corners)
        }
      }),
      { numRuns: RUNS },
    )
  })
})
