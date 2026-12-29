import { describe, expect, it } from 'vitest'
import {
  flightCandidate,
  stepsInTheWaySentence,
  type HouseSolidKind,
  type Point,
  type Porch,
  type PorchContext,
  type UnitSystem,
} from '../../../core'
import { createPorch } from '../../../core/porch/create-porch'
import {
  attachedAlong,
  BESIDE,
  block,
  contextWith,
  flight,
  porchOf,
} from '../../../core/porch/flight-beside-house-test-support'
import {
  threeSidedPorch,
  turnedAboutOrigin,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import {
  houseRefusalSentence,
  noRoomBesideHouseSentence,
  porchSizeSentence,
  porchStepsReadyInSceneSentence,
} from './porch-tool-messages'

const TURN_DEGREES = 30
const RECTANGLE_WIDTH_MM = 6000
const RECTANGLE_DEPTH_MM = 2500
const DECK_DROP_MM = 450
const PLATE_HEIGHT_MM = 2400

/** A porch 6000 across the plan and 2500 up it, from the origin, with no inside corners. */
function rectanglePorch(): Porch {
  return createPorch({
    id: 'porch-rectangle',
    edges: [
      { id: 'south', start: { x: 0, y: 0 } },
      { id: 'east', start: { x: RECTANGLE_WIDTH_MM, y: 0 } },
      { id: 'north', start: { x: RECTANGLE_WIDTH_MM, y: RECTANGLE_DEPTH_MM } },
      { id: 'west', start: { x: 0, y: RECTANGLE_DEPTH_MM } },
    ],
    deckDrop: DECK_DROP_MM,
    plateHeight: PLATE_HEIGHT_MM,
  })
}

describe('porchSizeSentence of a porch with inside corners', () => {
  it.each<[UnitSystem, string]>([
    ['metric', 'Porch 12.00 m by 8.00 m, floor area 36 m²'],
    ['imperial', `Porch 39'4 1/2" by 26'3", floor area 388 ft²`],
  ])('gives the box around an L and its floor area in a %s project', (units, sentence) => {
    expect(porchSizeSentence(wrapAroundPorch(), units)).toBe(sentence)
  })

  it.each<[UnitSystem, string]>([
    ['metric', 'Porch 14.00 m by 8.00 m, floor area 52 m²'],
    ['imperial', `Porch 45'11 1/8" by 26'3", floor area 560 ft²`],
  ])(
    'gives the box around a wrap-around on three sides and its floor area in a %s project',
    (units, sentence) => {
      expect(porchSizeSentence(threeSidedPorch(), units)).toBe(sentence)
    },
  )

  it('measures the box in the directions of the first edge when the L is turned 30 degrees', () => {
    const turned = turnedAboutOrigin(wrapAroundPorch(), TURN_DEGREES)

    expect(porchSizeSentence(turned, 'metric')).toBe('Porch 12.00 m by 8.00 m, floor area 36 m²')
  })
})

describe('porchSizeSentence of a rectangle porch', () => {
  it.each<[UnitSystem, string]>([
    ['metric', 'Porch 6.00 m by 2.50 m'],
    ['imperial', `Porch 19'8 1/4" by 8'2 3/8"`],
  ])('gives the two sides, with no floor area, in a %s project', (units, sentence) => {
    expect(porchSizeSentence(rectanglePorch(), units)).toBe(sentence)
  })
})

describe('porchStepsReadyInSceneSentence', () => {
  it('names the flight, the keys, and that in Walk the center dot aims and a click adds', () => {
    expect(porchStepsReadyInSceneSentence('South steps 1')).toBe(
      'South steps 1 ready. Arrow keys move them, Enter adds them. In Walk, the center dot aims them and a click adds them',
    )
  })
})

describe('noRoomBesideHouseSentence', () => {
  it.each<[HouseSolidKind, string]>([
    ['bay', 'No open edge has room for steps beside a bay window'],
    ['wall', 'No open edge has room for steps beside a wall of the house'],
    ['chimney', 'No open edge has room for steps beside a chimney'],
  ])('names the %s', (kind, sentence) => {
    expect(noRoomBesideHouseSentence(kind)).toBe(sentence)
  })
})

describe('houseRefusalSentence', () => {
  /** Covers every place on the east side of the porch beside the house. */
  const BESIDE_THE_EAST_SIDE = contextWith(block([2100, 3000, -2075, -75], { kind: 'chimney' }))
  const EAST_ONLY = attachedAlong(porchOf(BESIDE), 'south', 'west')
  const OVER_THE_EAST_SIDE: Point = { x: 2020, y: -1075 }
  const FAR_FROM_THE_PORCH: Point = { x: 1000, y: -9000 }

  function sentenceAt(porch: Porch, point: Point, context: PorchContext): string | undefined {
    const candidate = flightCandidate(porch, { point, snapRadiusMm: 100, lift: 0 }, context)
    return houseRefusalSentence(candidate, porch, context)
  }

  it('is the sentence of the edge in reach that the house blocks', () => {
    expect(sentenceAt(porchOf(BESIDE), OVER_THE_EAST_SIDE, BESIDE_THE_EAST_SIDE)).toBe(
      stepsInTheWaySentence('chimney'),
    )
  })

  it('names no edge when the house leaves no open edge any room', () => {
    expect(sentenceAt(EAST_ONLY, OVER_THE_EAST_SIDE, BESIDE_THE_EAST_SIDE)).toBe(
      noRoomBesideHouseSentence('chimney'),
    )
  })

  it.each([
    {
      label: 'for a flight that can be placed',
      porch: porchOf(BESIDE),
      point: { x: 1000, y: -2100 },
    },
    { label: 'far from every edge', porch: porchOf(BESIDE), point: FAR_FROM_THE_PORCH },
    {
      label: 'when flights fill every open edge',
      porch: { ...EAST_ONLY, steps: [flight('east', 1000, { width: 2000 })] },
      point: OVER_THE_EAST_SIDE,
    },
  ])('says nothing of the house $label', ({ porch, point }) => {
    expect(sentenceAt(porch, point, BESIDE_THE_EAST_SIDE)).toBeUndefined()
  })
})
