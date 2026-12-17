import { describe, expect, it } from 'vitest'
import { boxRoof } from '../commands/testing/box-roof'
import type { Roof } from '../model/roof'
import { oneStory } from './joined-roof-samples-test-support'
import { placedRoofBodies, type PlacedRoofBody } from './placed-roof-bodies'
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
})
