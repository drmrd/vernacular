import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { RoofProfile } from '../model/roof'
import {
  INSIDE_CORNER_PLATE_HEIGHT_MM,
  insideCornerPorch,
  wrapAroundPorch,
} from '../porch/porch-inside-corner-samples-test-support'
import { porchNodeOfId, porchNodesTwice, projectOf } from './porch-reuse-test-support'
import type { RoofPlaneNode, RoofSceneNode } from './roof-scene-node'

const LOWER_PITCH = 3
const OVERHANG_MM = 60
const BREAK_HEIGHT_MM = 450
const HEIGHT_TOLERANCE_MM = 1
const SLOPES = 4
const UPPER_PROFILE: RoofProfile = {
  breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: 0.25 }],
}
const DECK_PROFILE: RoofProfile = { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: 0 }] }

const SAMPLES: [string, (overrides: Partial<Porch>) => Porch][] = [
  ['a wrap-around porch', wrapAroundPorch],
  ['a porch with an inside corner', insideCornerPorch],
]

function roofOf(sample: (overrides: Partial<Porch>) => Porch, profile: RoofProfile): RoofSceneNode {
  const porch = sample({ roof: { pitch: LOWER_PITCH, overhang: OVERHANG_MM, profile } })
  const project = projectOf([], [porch])
  const roof = porchNodeOfId(porchNodesTwice(project, project).after, porch.id).roof
  if (roof === undefined) throw new Error('the porch has no roof node')
  return roof
}

function lowerPlanes(roof: RoofSceneNode): RoofPlaneNode[] {
  return roof.planes.filter((plane) => plane.tier === undefined && plane.deck !== true)
}

function upperPlanes(roof: RoofSceneNode): RoofPlaneNode[] {
  return roof.planes.filter((plane) => plane.tier === 1)
}

function heightsOf(planes: readonly RoofPlaneNode[]): number[] {
  return planes.flatMap((plane) => plane.pieces.flatMap((piece) => piece.map((c) => c.height)))
}

describe.each(SAMPLES)(
  'the roof node of %s with an upper plane above the break',
  (_name, sample) => {
    const roof = roofOf(sample, UPPER_PROFILE)

    it('has one lower plane and one upper plane for each slope, and no others', () => {
      expect(lowerPlanes(roof)).toHaveLength(SLOPES)
      expect(upperPlanes(roof)).toHaveLength(SLOPES)
      expect(roof.planes).toHaveLength(2 * SLOPES)
    })

    it('keeps every corner of a lower plane at or below the break and of an upper plane at or above it', () => {
      const breakHeight = INSIDE_CORNER_PLATE_HEIGHT_MM + BREAK_HEIGHT_MM

      for (const height of heightsOf(lowerPlanes(roof))) {
        expect(height).toBeLessThanOrEqual(breakHeight + HEIGHT_TOLERANCE_MM)
      }
      for (const height of heightsOf(upperPlanes(roof))) {
        expect(height).toBeGreaterThanOrEqual(breakHeight - HEIGHT_TOLERANCE_MM)
      }
    })

    it('gives the upper plane of a slope a frame of its own, apart from the lower plane of that slope', () => {
      expect(upperPlanes(roof)).toHaveLength(SLOPES)
      for (const upper of upperPlanes(roof)) {
        const lower = lowerPlanes(roof).find((plane) => plane.edgeId === upper.edgeId)

        expect(lower).toBeDefined()
        expect(upper.frame).not.toStrictEqual(lower?.frame)
      }
    })
  },
)

describe.each(SAMPLES)('the roof node of %s with a deck above the break', (_name, sample) => {
  it('has one deck plane', () => {
    const decks = roofOf(sample, DECK_PROFILE).planes.filter((plane) => plane.deck === true)

    expect(decks).toHaveLength(1)
  })
})

describe('the roof node of a wrap-around porch with a deck above the break', () => {
  it('holds the deck pieces of every roof body in its one deck plane', () => {
    const deck = roofOf(wrapAroundPorch, DECK_PROFILE).planes.find((plane) => plane.deck === true)

    expect(deck?.pieces.length).toBeGreaterThan(1)
  })
})
