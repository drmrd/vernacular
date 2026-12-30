import { describe, expect, it } from 'vitest'
import { setBay } from '../commands/handlers/bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  projectWithBays,
  refusalOf,
} from '../commands/handlers/bay-commands-test-support'
import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import { bayFromFaceMeasure } from './bay-from-face-measure'
import { HOUSE_WALL_THICKNESS_MM, houseWall } from './bay-house-test-support'
import { BAY_MESSAGES } from './bay-messages'
import { checkBaySize } from './bay-rules'
import { sampleBowBay } from './bay-test-support'

const HOST = HOUSE_WALL_THICKNESS_MM
const HOST_WALL = houseWall('south', { x: 0, y: 0 }, { x: 8000, y: 0 })
/** Each pinned value is within this many millimeters. */
const PINNED_TOLERANCE_MM = 0.01
const ROUND_TRIP_TOLERANCE_MM = 0.001

function expectWithin(actual: number | undefined, expected: number, tolerance: number): void {
  expect(Math.abs((actual ?? Number.NaN) - expected)).toBeLessThan(tolerance)
}

/**
 * There is no closed form from a shown measure back to the stored size, so the values are those of
 * an iteration that holds the other shown measure and the count: the sample bow shows a width of
 * 2444.275 and a depth of 431.240 at the outer face, and 2355.725 and 431.240 at the inner face.
 */
const TYPED = [
  { face: 'outer', measure: 'depth', value: 500, width: 2393.042, depth: 522.051 },
  { face: 'outer', measure: 'width', value: 2500, width: 2456.719, depth: 449.966 },
  { face: 'inner', measure: 'depth', value: 500, width: 2406.678, depth: 522.039 },
  { face: 'inner', measure: 'width', value: 2500, width: 2541.868, depth: 449.918 },
] as const

describe('the stored size that follows from a measure typed at a face of a bow', () => {
  it.each(TYPED)(
    'holds the other shown measure and the count when a $measure of $value is typed at the $face face',
    ({ face, measure, value, width, depth }) => {
      const result = bayFromFaceMeasure(sampleBowBay({ side: 'negative' }), HOST, {
        face,
        measure,
        value,
      })

      expectWithin(result.width, width, PINNED_TOLERANCE_MM)
      expectWithin(result.depth, depth, PINNED_TOLERANCE_MM)
      expect(result.segments).toBe(5)
    },
  )

  it('changes nothing else in the record and does not change the record it was given', () => {
    const bow = sampleBowBay({ side: 'negative' })
    const before = structuredClone(bow)

    const result = bayFromFaceMeasure(bow, HOST, { face: 'outer', measure: 'depth', value: 500 })

    expect(bow).toEqual(before)
    expect(withoutSize(result)).toEqual(withoutSize(before))
  })
})

function withoutSize(bay: Bay): Omit<Bay, 'width' | 'depth'> {
  const { width, depth, ...rest } = bay
  void [width, depth]
  return rest
}

describe('a measure typed at the value a face of a bow already shows', () => {
  const sizes = [
    { width: 2400, depth: 450, segments: 5 },
    { width: 2400, depth: 450, segments: 4 },
    { width: 2400, depth: 450, segments: 3 },
    { width: 2400, depth: 450, segments: 9 },
    { width: 2000, depth: 300, segments: 4 },
    { width: 2800, depth: 650, segments: 6 },
  ]
  const faces: BayFace[] = ['outer', 'inner']
  const cases = sizes.flatMap((size) => faces.map((face) => ({ ...size, face })))

  it.each(cases)(
    'returns the stored size of $width by $depth with $segments facets at the $face face for a width and for a depth',
    ({ face, ...size }) => {
      const bow = sampleBowBay({ ...size, side: 'negative' })
      const shown = bayFaceMeasures(bow, HOST, face)

      for (const measure of ['width', 'depth'] as const) {
        const result = bayFromFaceMeasure(bow, HOST, { face, measure, value: shown[measure] })

        expectWithin(result.width, size.width, ROUND_TRIP_TOLERANCE_MM)
        expectWithin(result.depth, size.depth, ROUND_TRIP_TOLERANCE_MM)
        expect(result.segments).toBe(size.segments)
      }
    },
  )
})

describe('a front or a side typed at a face of a bow, which has neither', () => {
  it.each(['front', 'startSide', 'endSide'] as const)(
    'leaves the bow as it was when %s is typed at either face',
    (measure) => {
      const bow = sampleBowBay({ side: 'negative' })

      for (const face of ['outer', 'inner'] as const) {
        expect(bayFromFaceMeasure(bow, HOST, { face, measure, value: 500 })).toEqual(bow)
      }
    },
  )

  it.each(['startDepth', 'endDepth'] as const)(
    'leaves the bow as it was when a %s of 0 is typed at either face',
    (measure) => {
      const bow = sampleBowBay({ side: 'negative' })

      for (const face of ['outer', 'inner'] as const) {
        expect(bayFromFaceMeasure(bow, HOST, { face, measure, value: 0 })).toEqual(bow)
      }
    },
  )
})

describe('a depth below 0 typed at a face of a bow on walls thinner than its host', () => {
  it('is stored as 0, which the rules refuse as too shallow a bay', () => {
    const bow = sampleBowBay({ side: 'negative', wallThickness: 100 })
    const thickness = 450

    const result = bayFromFaceMeasure(bow, thickness, {
      face: 'outer',
      measure: 'depth',
      value: -20,
    })

    expect(checkBaySize(result, { ...HOST_WALL, thickness })).toBe(BAY_MESSAGES.depthTooSmall)
    expect(result).toEqual({ ...bow, depth: 0 })
  })
})

describe('an outer width typed on a bow that no size of the bow reads at that face', () => {
  it('stops after its last step and gives a size that a change of the bow is refused', () => {
    const bow = sampleBowBay()
    const { width, depth } = bayFromFaceMeasure(bow, HOST, {
      face: 'outer',
      measure: 'width',
      value: 400,
    })
    const project = projectWithBays({ ground: [bow] })

    const refusal = refusalOf(
      bayDispatcher(project),
      setBay(GROUND_FLOOR_ID, 'bay-1', { width, depth }),
    )

    expectMessage(refusal, BAY_MESSAGES.widthTooSmall)
  })
})

describe('a width below 0 typed at a face of a bow', () => {
  it('is stored as 0, which the rules refuse as too narrow a bay', () => {
    const bow = sampleBowBay({ side: 'negative', width: 900, depth: 450, segments: 7 })
    const thickness = 300

    const result = bayFromFaceMeasure(bow, thickness, {
      face: 'inner',
      measure: 'width',
      value: -200,
    })

    expect(checkBaySize(result, { ...HOST_WALL, thickness })).toBe(BAY_MESSAGES.widthTooSmall)
    expect(result).toEqual({ ...bow, width: 0 })
  })
})
