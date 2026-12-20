import { describe, expect, it } from 'vitest'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { checkedRoof, eavePlanes, roofBody, roofBodyPlanes } from '../index'
import { eavePlaneHeightAt } from './roof-body'
import { createRoof } from './create-roof'
import {
  gambrelDeckRoof,
  gambrelRoof,
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_LOWER_PITCH,
  mansardDeckRoof,
  mansardRoof,
} from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PLATE_HEIGHT_MM = 3000
const FAR_MM = 1000000
const OUTLINE_WIDTH_MM = 10000
const OUTLINE_DEPTH_MM = 8000

/**
 * The 10 m by 8 m rectangle turned so that its long side runs along (4, 3): every corner is the
 * sample corner x * (0.8, 0.6) + y * (-0.6, 0.8), so (10000, 0) is (8000, 6000), (10000, 8000) is
 * (3200, 12400), and (0, 8000) is (-4800, 6400).
 */
const TURNED_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 8000, y: 6000 },
  { x: 3200, y: 12400 },
  { x: -4800, y: 6400 },
]

/** The sample rectangle stored clockwise, so every edge is walked the other way around. The model keeps outlines counterclockwise, so these reach the geometry through `checkedRoof`. */
const CLOCKWISE_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 0, y: OUTLINE_DEPTH_MM },
  { x: OUTLINE_WIDTH_MM, y: OUTLINE_DEPTH_MM },
  { x: OUTLINE_WIDTH_MM, y: 0 },
]

function roofOn(corners: Point[], breaks: { height: number; pitchAbove: number }[]): Roof {
  return createRoof({
    id: 'deck-sample',
    edges: corners.map((start, index) => ({ start, id: `side-${index}` })),
    pitch: MANSARD_LOWER_PITCH,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: PLATE_HEIGHT_MM,
    profile: { breaks },
  })
}

const DECK = { height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: 0 }

const FOUR_SIDED_DECKS: [string, Roof][] = [
  ['the sample rectangle', mansardDeckRoof()],
  ['a rectangle turned to run along (4, 3)', roofOn(TURNED_CORNERS, [DECK])],
  [
    'a rectangle stored clockwise, wound by the roof rules',
    checkedRoof(roofOn(CLOCKWISE_CORNERS, [DECK])),
  ],
]

const DECKED_ROOFS: [string, Roof, number][] = [
  ...FOUR_SIDED_DECKS.map(([name, roof]): [string, Roof, number] => [name, roof, 4]),
  ['the gambrel', gambrelDeckRoof(), 2],
]

function centerOf(roof: Roof): Point {
  const corners = roof.outline.map((edge) => edge.start)
  return {
    x: corners.reduce((sum, corner) => sum + corner.x, 0) / corners.length,
    y: corners.reduce((sum, corner) => sum + corner.y, 0) / corners.length,
  }
}

describe('eavePlanes of a roof with a deck', () => {
  it.each([
    ['the mansard', mansardDeckRoof(), mansardRoof()],
    ['the gambrel', gambrelDeckRoof(), gambrelRoof()],
  ])('is the same as for %s with a shallow upper slope', (_name, decked, sloped) => {
    expect(eavePlanes(decked)).toStrictEqual(eavePlanes(sloped))
  })

  it.each(FOUR_SIDED_DECKS)('is the same as without a profile on %s', (_name, decked) => {
    const { outline, pitch, overhang, rakeOverhang } = decked
    const plain = createRoof({
      id: decked.id,
      edges: outline.map(({ id, start }) => ({ id, start })),
      pitch,
      overhang,
      rakeOverhang,
      plateHeight: PLATE_HEIGHT_MM,
    })

    expect(eavePlanes(decked)).toStrictEqual(eavePlanes(plain))
  })
})

describe('the lower planes of roofBodyPlanes for a roof with a deck', () => {
  it.each(DECKED_ROOFS)('are the eave planes in outline order on %s', (_name, roof, count) => {
    expect(roofBodyPlanes(roof).slice(0, count)).toStrictEqual(eavePlanes(roof))
  })

  it.each(DECKED_ROOFS)('keep the roof pitch, no rise, and no tier on %s', (_name, roof, count) => {
    const lower = roofBodyPlanes(roof).slice(0, count)

    expect(lower.map((plane) => [plane.pitch, plane.rise, 'tier' in plane])).toStrictEqual(
      Array.from({ length: count }, () => [MANSARD_LOWER_PITCH, 0, false]),
    )
  })

  it.each(DECKED_ROOFS)('rise toward the inside of %s', (_name, roof, count) => {
    const center = centerOf(roof)

    const lower = roofBodyPlanes(roof).slice(0, count)

    expect(
      lower.map((plane) => dot(subtract(center, plane.origin), plane.inward) > 0),
    ).toStrictEqual(Array.from({ length: count }, () => true))
  })
})

/** The fields of a plane, whichever way the plane type models a deck. */
function fieldsOf(plane: object): Record<string, unknown> {
  return { ...plane }
}

function deckPlanesOf(roof: Roof) {
  return roofBodyPlanes(roof).filter((plane) => fieldsOf(plane).deck === true)
}

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value]
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(numbersIn)
  return []
}

// The deck sits at the plate height plus the break height: 3000 + 2000 = 5000.
const DECK_HEIGHT_MM = PLATE_HEIGHT_MM + MANSARD_BREAK_HEIGHT_MM

function probePoints(roof: Roof): Point[] {
  return [
    centerOf(roof),
    roof.outline[0]!.start,
    { x: -FAR_MM, y: FAR_MM },
    { x: FAR_MM, y: -FAR_MM },
  ]
}

describe('roofBodyPlanes for a roof with a deck', () => {
  it.each(DECKED_ROOFS)(
    'ends with one deck plane after the lower planes of %s',
    (_name, roof, count) => {
      // Each of the `count` eave edges has a lower plane; the break gives one deck, not one per edge.
      expect(roofBodyPlanes(roof)).toHaveLength(count + 1)
      expect(deckPlanesOf(roof)).toStrictEqual(roofBodyPlanes(roof).slice(count))
    },
  )

  it.each(DECKED_ROOFS)(
    'makes that plane level at the break height, tier 1, with no edge on %s',
    (_name, roof) => {
      const [deck] = deckPlanesOf(roof)

      expect(fieldsOf(deck!)).toMatchObject({
        deck: true,
        pitch: 0,
        rise: MANSARD_BREAK_HEIGHT_MM,
        tier: 1,
      })
      expect(fieldsOf(deck!).edgeId).toBeUndefined()
    },
  )

  it.each(DECKED_ROOFS)(
    'has a deck plane at the same finite height everywhere on %s',
    (_name, roof) => {
      const body = roofBody(roof, FLOOR)
      const [deck] = deckPlanesOf(roof)
      expect(deckPlanesOf(roof)).toHaveLength(1)

      const heights = probePoints(roof).map((point) => eavePlaneHeightAt(body, deck!, point))

      expect(heights).toStrictEqual(heights.map(() => DECK_HEIGHT_MM))
    },
  )
})

describe('roofBodyPlanes for a roof with a break above its deck', () => {
  // Break 1 at 2000 is the deck. Break 2 at 3000 stands above the deck, so nothing lies on it.
  const roof: Roof = {
    ...mansardDeckRoof(),
    profile: {
      breaks: [
        { height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: 0 },
        { height: 3000, pitchAbove: 0.5 },
      ],
    },
  }

  it('gives the four lower planes and the deck, and no plane for the second break', () => {
    expect(roofBodyPlanes(roof)).toHaveLength(5)
    expect(deckPlanesOf(roof)).toStrictEqual(roofBodyPlanes(roof).slice(4))
  })

  it('keeps the deck at the first break height and tier 1', () => {
    const [deck] = deckPlanesOf(roof)

    expect(fieldsOf(deck!)).toMatchObject({ pitch: 0, rise: MANSARD_BREAK_HEIGHT_MM, tier: 1 })
  })

  it('has only finite numbers in every plane', () => {
    const numbers = numbersIn(roofBodyPlanes(roof))

    expect(numbers.length).toBeGreaterThan(0)
    expect(numbers.filter((number) => !Number.isFinite(number))).toStrictEqual([])
  })

  it('has a deck plane at the plate height plus the first break height everywhere', () => {
    const body = roofBody(roof, FLOOR)
    const [deck] = deckPlanesOf(roof)
    expect(deckPlanesOf(roof)).toHaveLength(1)

    const heights = probePoints(roof).map((point) => eavePlaneHeightAt(body, deck!, point))

    expect(heights).toStrictEqual(heights.map(() => DECK_HEIGHT_MM))
  })
})
