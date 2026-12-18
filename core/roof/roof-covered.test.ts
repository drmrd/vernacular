import { describe, expect, it } from 'vitest'
import { boxRoof } from '../commands/testing/box-roof'
import type { Roof } from '../model/roof'
import {
  joinedSamplePorch,
  oneStory,
  placedOf,
  sampleFloor,
  underMain,
} from './joined-roof-samples-test-support'
import { placedRoofBodies, placedRoofBodyOf, type PlacedRoofBody } from './placed-roof-bodies'
import { isRoofCovered } from './roof-covered'

/** The candidate placed last on the same story as the existing roofs, and the existing bodies. */
function placedAmong(existing: Roof[], candidate: Roof) {
  const placed = placedRoofBodies(oneStory([...existing, candidate]))
  const others: PlacedRoofBody[] = placed.slice(0, -1)
  return { candidate: placed[placed.length - 1]!, others }
}

function covered(existing: Roof[], candidate: Roof): boolean {
  const placed = placedAmong(existing, candidate)
  return isRoofCovered(placed.candidate, placed.others)
}

describe('isRoofCovered', () => {
  const existing = boxRoof('existing')

  it('is true for a roof identical to an existing roof', () => {
    expect(covered([existing], boxRoof('candidate'))).toBe(true)
  })

  it('is true for a roof that lies wholly under a larger roof', () => {
    const inside = boxRoof('candidate', {
      westMm: 2000,
      southMm: 1000,
      widthMm: 4000,
      depthMm: 3000,
    })

    expect(covered([existing], inside)).toBe(true)
  })

  it('is false for a roof that reaches past the eave of an existing roof', () => {
    expect(covered([existing], boxRoof('candidate', { widthMm: 14_000 }))).toBe(false)
  })

  it('is false when there are no other roofs', () => {
    expect(covered([], boxRoof('candidate'))).toBe(false)
  })

  describe('across a porch roof and across floors', () => {
    const lowRoof = (id: string, options: Parameters<typeof boxRoof>[1]): Roof => ({
      ...boxRoof(id, { overhang: 0, pitch: 0.25, ...options }),
      plateHeight: 1000,
    })

    it('is true for a roof that lies wholly under the roof of a porch', () => {
      const floor = sampleFloor('ground', 0, { porches: [joinedSamplePorch()] })
      const porchBody = placedRoofBodies({ floors: [floor] })
      const roof = lowRoof('candidate', {
        westMm: 3500,
        southMm: -1500,
        widthMm: 3000,
        depthMm: 1000,
      })
      const candidate = placedRoofBodyOf({ source: roof, roof }, floor, porchBody.length)

      expect(isRoofCovered(candidate, porchBody)).toBe(true)
    })

    it('is true for a roof that lies wholly under the roof of a floor above', () => {
      const lower = lowRoof('candidate', {
        westMm: 2000,
        southMm: 1000,
        widthMm: 4000,
        depthMm: 3000,
      })
      const project = underMain([lower])
      const others = [placedOf(project, 'roof-sample')]

      expect(isRoofCovered(placedOf(project, 'candidate'), others)).toBe(true)
    })

    it('is false for a roof that lies over the roof of a floor below', () => {
      const lower = lowRoof('candidate', {
        westMm: 2000,
        southMm: 1000,
        widthMm: 4000,
        depthMm: 3000,
      })
      const project = underMain([lower])
      const others = [placedOf(project, 'candidate')]

      expect(isRoofCovered(placedOf(project, 'roof-sample'), others)).toBe(false)
    })
  })
})
