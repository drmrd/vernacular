import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { RoofProfile } from '../model/roof'
import { samplePorch } from '../porch/porch-samples-test-support'
import { porchRoofNodeOf } from './porch-reuse-test-support'

const PORCH_ID = 'porch-sample'
const UPPER_PROFILE: RoofProfile = { breaks: [{ height: 450, pitchAbove: 0.25 }] }
const DECK_PROFILE: RoofProfile = { breaks: [{ height: 600, pitchAbove: 0 }] }

function mansardPorch(profile: RoofProfile): Porch {
  return samplePorch({ roof: { pitch: 3, overhang: 60, profile } })
}

describe('the paint references of the planes of a porch roof with a profile', () => {
  it('gives each upper plane the porch roof reference of its edge and its tier', () => {
    const upper = porchRoofNodeOf(mansardPorch(UPPER_PROFILE)).planes.filter(
      (plane) => plane.tier === 1,
    )

    expect(upper.length).toBeGreaterThan(0)
    for (const plane of upper) {
      expect(plane.surface).toStrictEqual({
        kind: 'porch-roof',
        porchId: PORCH_ID,
        edgeId: plane.edgeId,
        tier: 1,
      })
    }
  })

  it('gives the deck the deck reference of its porch', () => {
    const decks = porchRoofNodeOf(mansardPorch(DECK_PROFILE)).planes.filter(
      (plane) => plane.deck === true,
    )

    expect(decks).toHaveLength(1)
    expect(decks[0]?.surface).toStrictEqual({ kind: 'porch-roof-deck', porchId: PORCH_ID })
  })

  it('falls every plane back to the whole porch roof', () => {
    const planes = porchRoofNodeOf(mansardPorch(UPPER_PROFILE)).planes

    for (const plane of planes) {
      expect(plane.fallbackSurface).toStrictEqual({ kind: 'porch-roof', porchId: PORCH_ID })
    }
  })

  it('leaves the tier off the reference of a lower plane', () => {
    const lower = porchRoofNodeOf(mansardPorch(UPPER_PROFILE)).planes.filter(
      (plane) => plane.tier === undefined,
    )

    expect(lower.length).toBeGreaterThan(0)
    for (const plane of lower) expect(plane.surface).not.toHaveProperty('tier')
  })
})
