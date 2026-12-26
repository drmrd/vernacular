import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { bayFaceMeasures, type BayFace } from './bay-face-measures'
import { bayFromFaceMeasure, type TypedBayMeasure } from './bay-from-face-measure'
import { bayFromTypedMeasure } from './bay-from-typed-measure'
import { sampleBay, sampleBowBay, sampleBoxBay } from './bay-test-support'

const NO_BOW_OF_THAT_SIZE = {
  rule: 'bay/bow-size',
  message: 'No bow window on this wall can have that size',
  detail: null,
}
/** A typed length may be read back this far from what was typed, in millimeters. */
const READ_BACK_TOLERANCE_MM = 1
const SWEEP_STEP_MM = 50
const THIN_WALL_MM = 114
const THICK_WALL_MM = 316
const WALLS_MM = [THIN_WALL_MM, 200, THICK_WALL_MM, 400]
const FACES: readonly BayFace[] = ['outer', 'inner']
/** The sizes of the presets of the bow window. */
const BOW_PRESETS = [
  { width: 2000, depth: 300, segments: 4 },
  { width: 2400, depth: 450, segments: 5 },
  { width: 2800, depth: 650, segments: 6 },
]
const SWEPT = {
  width: { from: 600, to: 4000 },
  depth: { from: 150, to: 1200 },
} as const

interface Entry {
  readonly bow: Bay
  readonly wall: number
  readonly typed: TypedBayMeasure & { readonly measure: keyof typeof SWEPT }
}

function sweptValues(measure: keyof typeof SWEPT): number[] {
  const { from, to } = SWEPT[measure]
  return Array.from({ length: (to - from) / SWEEP_STEP_MM + 1 }, (_, i) => from + i * SWEEP_STEP_MM)
}

function entriesOf(measure: keyof typeof SWEPT, wall: number, face: BayFace): Entry[] {
  return BOW_PRESETS.flatMap((preset) =>
    sweptValues(measure).map((value) => ({
      bow: sampleBowBay(preset),
      wall,
      typed: { face, measure, value },
    })),
  )
}

function readsBack(bay: Bay, { wall, typed }: Entry): boolean {
  const read = bayFaceMeasures(bay, wall, typed.face)[typed.measure]
  return Math.abs(read - typed.value) <= READ_BACK_TOLERANCE_MM
}

/**
 * Whether the entry gets a bay that reads the typed length, or the refusal of a length that the
 * solved bow does not read.
 */
function isAnswered(entry: Entry): boolean {
  const { bow, wall, typed } = entry
  const outcome = bayFromTypedMeasure(bow, wall, typed)
  if ('bay' in outcome) return readsBack(outcome.bay, entry)
  expect(outcome.rejection).toEqual(NO_BOW_OF_THAT_SIZE)
  return !readsBack(bayFromFaceMeasure(bow, wall, typed), entry)
}

function wronglyAnswered(entries: readonly Entry[]): string[] {
  return entries
    .filter((entry) => !isAnswered(entry))
    .map(({ bow, typed }) => `${bow.segments ?? 0} facets at ${typed.value}`)
}

const HOST_WALL_MM = 400
const UNREACHABLE = [
  {
    name: 'an outer width far narrower than the bow',
    bow: sampleBowBay(),
    wall: THICK_WALL_MM,
    typed: { face: 'outer', measure: 'width', value: 750 },
  },
  {
    name: 'an inner depth that the solved bow misses by 9 mm',
    bow: sampleBowBay({ width: 2000, depth: 300, segments: 4, wallThickness: 100 }),
    wall: HOST_WALL_MM,
    typed: { face: 'inner', measure: 'depth', value: 250 },
  },
  {
    name: 'an inner depth whose solved bow reads no number',
    bow: sampleBowBay({ wallThickness: 100 }),
    wall: HOST_WALL_MM,
    typed: { face: 'inner', measure: 'depth', value: 150 },
  },
] as const

describe('a length typed for a bow that no bow on the wall can have', () => {
  it.each(UNREACHABLE)(
    'is refused with the rule and the message of the size of a bow: $name',
    ({ bow, wall, typed }) => {
      expect(bayFromTypedMeasure(bow, wall, typed)).toEqual({ rejection: NO_BOW_OF_THAT_SIZE })
    },
  )
})

const SWEEPS = (['width', 'depth'] as const).flatMap((measure) =>
  WALLS_MM.flatMap((wall) => FACES.map((face) => ({ measure, wall, face }))),
)

describe('every length typed for the presets of a bow', () => {
  it.each(SWEEPS)(
    'reads back within 1 mm or is refused: $measure at the $face face of a wall of $wall mm',
    ({ measure, wall, face }) => {
      expect(wronglyAnswered(entriesOf(measure, wall, face))).toEqual([])
    },
  )

  it('is never refused for an outer width on a wall of 114 mm', () => {
    const refused = entriesOf('width', THIN_WALL_MM, 'outer').filter(
      ({ bow, wall, typed }) => 'rejection' in bayFromTypedMeasure(bow, wall, typed),
    )

    expect(refused).toEqual([])
  })
})

const MEASURES = ['depth', 'width', 'front', 'startSide', 'endSide', 'sides'] as const
/** The first is too short for the bay rules, which are not judged here. */
const TYPED_MM = [100, 900, 2500]
const STRAIGHT_BAYS = [
  { name: 'canted bay', bay: sampleBay() },
  { name: 'box bay', bay: sampleBoxBay() },
]

describe('a length typed for a bay with straight facets', () => {
  it.each(STRAIGHT_BAYS)(
    'gives the $name that the face measure gives, for each measure at either face',
    ({ bay }) => {
      const entries = MEASURES.flatMap((measure) =>
        FACES.flatMap((face) => TYPED_MM.map((value) => ({ face, measure, value }))),
      )

      for (const typed of entries) {
        expect(bayFromTypedMeasure(bay, THICK_WALL_MM, typed)).toEqual({
          bay: bayFromFaceMeasure(bay, THICK_WALL_MM, typed),
        })
      }
    },
  )
})

const STRAIGHT_FACET_MEASURES = ['front', 'startSide', 'endSide', 'sides'] as const

describe('a measure of a straight facet typed for a bow', () => {
  it.each(STRAIGHT_FACET_MEASURES)(
    'gives the bow back unchanged and refuses nothing: %s',
    (measure) => {
      const bow = sampleBowBay()

      for (const face of FACES) {
        const typed = { face, measure, value: 900 }

        expect(bayFromTypedMeasure(bow, THICK_WALL_MM, typed)).toEqual({ bay: bow })
      }
    },
  )
})
