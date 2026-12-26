import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { createPorch } from './create-porch'
import { dragged, draggedCorner } from './porch-drag-test-support'
import {
  bayFlight,
  flightPlace,
  flightPlaces,
  FOUR_FLIGHTS,
  foldedBayPorch,
} from './porch-folded-bay-test-support'
import { SAMPLE_SUPPORTS } from './porch-inside-corner-samples-test-support'
import { turned } from './porch-outline-carried-over-test-support'
import { clockwiseForm } from './porch-samples-test-support'
import { stepsFittedTo } from './porch-steps-fit'

const BAY_FRONT_FLAT: Point = { x: 4500, y: -2400 }
const EAST_FRONT_LEVEL_WITH_BAY: Point = { x: 8000, y: -4400 }
const BAY_FRONT_SHALLOWER: Point = { x: 4500, y: -3900 }
const BAY_FRONT_DEEPER: Point = { x: 4500, y: -4900 }

const BAY_FRONT_WEST_CORNER: Point = { x: 3000, y: -4400 }
const EAST_END_CORNER: Point = { x: 10000, y: -2400 }
const EAST_FRONT_WEST_CORNER: Point = { x: 6000, y: -2400 }
/** Folds the bay into the front and leaves 1.5 mm of the east front, at the end of the porch. */
const JUST_SHORT_OF_THE_EAST_END: Point = { x: 9998.5, y: -4400 }
/** Both fold the bay front away and leave only 1000 mm or 100 mm of it before the merge. */
const CORNER_FOLDS: readonly Point[] = [
  { x: 5000, y: -2400 },
  { x: 5900, y: -2400 },
]

/** Where the flights of the front lie along the line the folded bay front leaves them on. */
const FRONT_CENTERS: readonly [string, Point][] = [
  ['bay-front-steps', { x: 4500, y: -2400 }],
  ['east-front-steps', { x: 8000, y: -2400 }],
  ['west-front-steps', { x: 1500, y: -2400 }],
]

/** The same porch with its outline stored from the edge with the id on. */
function storedFrom(porch: Porch, edgeId: string): Porch {
  const index = porch.outline.findIndex((edge) => edge.id === edgeId)
  return { ...porch, outline: [...porch.outline.slice(index), ...porch.outline.slice(0, index)] }
}

const ARM_END_ON_THE_FRONT_WALL: Point = { x: 11200, y: 0 }

/** A turn at which the merge leaves the old bay front a little over 0.001 mm off the new front. */
const TURN_THAT_BENDS_THE_MERGE_DEGREES = (0.7749561846325901 * 180) / Math.PI
const toThousandth = (value: number): number => Math.round(value * 1000) / 1000
const turnedBy =
  (degrees: number) =>
  (point: Point): Point =>
    turned([point], degrees)[0]!
const turnedAsAFileHoldsIt =
  (degrees: number) =>
  (point: Point): Point => {
    const { x, y } = turnedBy(degrees)(point)
    return { x: toThousandth(x), y: toThousandth(y) }
  }

/** A porch that wraps the south and east faces of a building whose corner is at (10000, 0). */
function wrappingPorch(): Porch {
  return createPorch({
    id: 'porch-wrapping',
    edges: [
      { id: 'front', start: { x: 0, y: -2400 } },
      { id: 'east', start: { x: 12400, y: -2400 } },
      { id: 'arm-end', start: { x: 12400, y: 4000 } },
      { id: 'east-wall', start: { x: 10000, y: 4000 }, kind: 'attached' },
      { id: 'front-wall', start: { x: 10000, y: 0 }, kind: 'attached' },
      { id: 'west', start: { x: 0, y: 0 } },
    ],
    deckDrop: 450,
    plateHeight: 2400,
    supports: SAMPLE_SUPPORTS,
    roof: { pitch: 0.25, overhang: 300 },
    steps: [bayFlight('front', 1500), bayFlight('arm-end', 1200)],
  })
}

interface Variant {
  readonly map: (point: Point) => Point
  /** Stores the edges the other way round, each flight measured from the other end of its edge. */
  readonly reversed: boolean
}

function lengthOfEdge(porch: Porch, edgeId: string): number {
  const index = porch.outline.findIndex((edge) => edge.id === edgeId)
  const from = porch.outline[index]!.start
  const to = porch.outline[(index + 1) % porch.outline.length]!.start
  return Math.hypot(to.x - from.x, to.y - from.y)
}

function variantOf(porch: Porch, { map, reversed }: Variant): Porch {
  const mapped = {
    ...porch,
    outline: porch.outline.map((edge) => ({ ...edge, start: map(edge.start) })),
  }
  if (!reversed) return mapped
  const steps = porch.steps.map((flight) => ({
    ...flight,
    position: lengthOfEdge(porch, flight.edgeId) - flight.position,
  }))
  return { ...clockwiseForm(mapped), steps }
}

const VARIANTS: readonly (Variant & { form: string })[] = [
  {
    form: 'mirrored, with its bay on the west side',
    map: ({ x, y }) => ({ x: y, y: x }),
    reversed: true,
  },
  { form: 'stored clockwise', map: (point) => point, reversed: true },
  { form: 'turned by 30 degrees', map: (point) => turned([point])[0]!, reversed: false },
]

describe('stepsAfterResize of a drag that folds an entry bay flat', () => {
  it('keeps each flight of the front in place and drops the one on a side with no length', () => {
    const after = dragged(foldedBayPorch(), 'bay-front', BAY_FRONT_FLAT)

    expect(flightPlaces(after)).toEqual(
      FRONT_CENTERS.map(([id, center]) => flightPlace(id, center)),
    )
  })

  it('keeps each flight when a bay side loses its length, but the one on that side', () => {
    const porch = foldedBayPorch([...FOUR_FLIGHTS, bayFlight('bay-east', 1000)])

    const after = dragged(porch, 'east-front', EAST_FRONT_LEVEL_WITH_BAY)

    expect(flightPlaces(after)).toEqual([
      flightPlace('bay-front-steps', { x: 4500, y: -4400 }),
      flightPlace('bay-west-steps', { x: 3000, y: -3400 }),
      flightPlace('east-front-steps', { x: 8000, y: -4400 }),
      flightPlace('west-front-steps', { x: 1500, y: -2400 }),
    ])
  })

  it('leaves two flights that meet at the old corner of the bay where they are', () => {
    const porch = foldedBayPorch([bayFlight('west-front', 2400), bayFlight('bay-front', 600)])

    const after = dragged(porch, 'bay-front', BAY_FRONT_FLAT)

    expect(flightPlaces(after)).toEqual([
      flightPlace('bay-front-steps', { x: 3600, y: -2400 }),
      flightPlace('west-front-steps', { x: 2400, y: -2400 }),
    ])
  })

  it('drops a flight whose place is on an attached side after the fold', () => {
    const after = dragged(wrappingPorch(), 'arm-end', ARM_END_ON_THE_FRONT_WALL)

    expect(after.outline.find((edge) => edge.id === 'arm-end')?.kind).toBe('attached')
    expect(flightPlaces(after)).toEqual([flightPlace('front-steps', { x: 1500, y: -2400 })])
  })

  it('keeps each flight of the front on a turned porch stored to 0.001 mm', () => {
    const bentTurn = turnedBy(TURN_THAT_BENDS_THE_MERGE_DEGREES)
    const map = turnedAsAFileHoldsIt(TURN_THAT_BENDS_THE_MERGE_DEGREES)
    const porch = variantOf(foldedBayPorch(), { map, reversed: false })

    const after = dragged(porch, 'bay-front', bentTurn(BAY_FRONT_FLAT))

    expect(flightPlaces(after)).toEqual(
      FRONT_CENTERS.map(([id, center]) => flightPlace(id, bentTurn(center))),
    )
  })

  it.each(VARIANTS)('keeps the same places on a porch $form', ({ map, reversed }) => {
    const porch = variantOf(foldedBayPorch(), { map, reversed })

    const after = dragged(porch, 'bay-front', map(BAY_FRONT_FLAT))

    expect(flightPlaces(after)).toEqual(
      FRONT_CENTERS.map(([id, center]) => flightPlace(id, map(center))),
    )
  })
})

describe('stepsAfterResize of a corner drag that folds an entry bay flat', () => {
  it.each(CORNER_FOLDS)('keeps every flight of the front whole with the corner at x = $x', (to) => {
    const after = draggedCorner(foldedBayPorch(), BAY_FRONT_WEST_CORNER, to)

    expect(flightPlaces(after)).toEqual(
      FRONT_CENTERS.map(([id, center]) => flightPlace(id, center)),
    )
  })

  it('keeps both flights of the bay front, for which the merged edge has room', () => {
    const second = { ...bayFlight('bay-front', 2100), id: 'bay-front-steps-second' }
    const porch = foldedBayPorch([bayFlight('bay-front', 700), second])

    const after = draggedCorner(porch, BAY_FRONT_WEST_CORNER, { x: 5000, y: -2400 })

    expect(flightPlaces(after)).toEqual([
      flightPlace('bay-front-steps', { x: 3700, y: -2400 }),
      flightPlace('bay-front-steps-second', { x: 5100, y: -2400 }),
    ])
  })

  it('moves a flight back onto the merged edge when the drag also shortens it', () => {
    const after = draggedCorner(foldedBayPorch(), EAST_END_CORNER, EAST_FRONT_LEVEL_WITH_BAY)

    expect(flightPlaces(after)).toEqual([
      flightPlace('bay-front-steps', { x: 4500, y: -4400 }),
      flightPlace('bay-west-steps', { x: 3000, y: -3400 }),
      flightPlace('east-front-steps', { x: 7400, y: -4400 }),
      flightPlace('west-front-steps', { x: 1500, y: -2400 }),
    ])
  })

  it('slides the flights of a shortened merged edge apart and drops none', () => {
    const inner = { ...bayFlight('east-front', 700), id: 'east-front-steps-inner' }
    const porch = foldedBayPorch([
      bayFlight('bay-front', 2400),
      inner,
      bayFlight('east-front', 2000),
    ])

    const after = draggedCorner(porch, EAST_END_CORNER, EAST_FRONT_LEVEL_WITH_BAY)

    expect(flightPlaces(after)).toEqual([
      flightPlace('bay-front-steps', { x: 5000, y: -4400 }),
      flightPlace('east-front-steps', { x: 7400, y: -4400 }),
      flightPlace('east-front-steps-inner', { x: 6200, y: -4400 }),
    ])
  })

  it('keeps a flight off the porch end when the fold leaves 1.5 mm of its edge there', () => {
    const porch = storedFrom(foldedBayPorch(), 'east-end')

    const after = draggedCorner(porch, EAST_FRONT_WEST_CORNER, JUST_SHORT_OF_THE_EAST_END)

    expect(flightPlaces(after)).toEqual([
      flightPlace('bay-front-steps', { x: 4500, y: -4400 }),
      flightPlace('bay-west-steps', { x: 3000, y: -3400 }),
      flightPlace('east-front-steps', { x: 8000, y: -4400 }),
      flightPlace('west-front-steps', { x: 1500, y: -2400 }),
    ])
  })

  it.each(VARIANTS)('keeps the same places on a porch $form', ({ map, reversed }) => {
    const porch = variantOf(foldedBayPorch(), { map, reversed })

    const after = draggedCorner(porch, map(BAY_FRONT_WEST_CORNER), map({ x: 5000, y: -2400 }))

    expect(flightPlaces(after)).toEqual(
      FRONT_CENTERS.map(([id, center]) => flightPlace(id, map(center))),
    )
  })
})

/** A turn at which a collapsed bay side, stored to 0.001 mm, keeps a little more than that. */
const TURN_THAT_LEAVES_A_SLIVER_DEGREES = 25

describe('stepsAfterResize on a turned porch that keeps a sliver of the folded bay side', () => {
  const turn = turnedBy(TURN_THAT_LEAVES_A_SLIVER_DEGREES)
  const asStored = turnedAsAFileHoldsIt(TURN_THAT_LEAVES_A_SLIVER_DEGREES)
  const porch = variantOf(foldedBayPorch(), { map: asStored, reversed: false })
  const frontFlights = FRONT_CENTERS.map(([id, center]) => flightPlace(id, turn(center)))

  it('drops the flight of that side after a drag of the bay front', () => {
    const after = dragged(porch, 'bay-front', turn(BAY_FRONT_FLAT))

    expect(flightPlaces(after)).toEqual(frontFlights)
  })

  it('drops the flight of that side after a drag of the corner of the bay front', () => {
    const corner = asStored(BAY_FRONT_WEST_CORNER)

    const after = draggedCorner(porch, corner, turn({ x: 5000, y: -2400 }))

    expect(flightPlaces(after)).toEqual(frontFlights)
  })
})

describe('stepsAfterResize of a drag that folds no side away', () => {
  it('fits the flights to the new outline as stepsFittedTo does', () => {
    const porch = foldedBayPorch()

    const after = dragged(porch, 'bay-front', BAY_FRONT_SHALLOWER)

    expect(after.steps).not.toEqual(FOUR_FLIGHTS)
    expect(after.steps).toEqual(stepsFittedTo(porch, after.outline))
  })

  it('gives the stored array itself when no flight changes', () => {
    const porch = foldedBayPorch()

    const after = dragged(porch, 'bay-front', BAY_FRONT_DEEPER)

    expect(after.steps).toBe(porch.steps)
  })
})
