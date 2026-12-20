import { describe, expect, it } from 'vitest'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { checkedRoof, eavePlanes, roofBodyPlanes } from '../index'
import { createRoof } from './create-roof'
import {
  gambrelDeckRoof,
  gambrelRoof,
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_LOWER_PITCH,
  mansardDeckRoof,
  mansardRoof,
} from './two-plane-roof-samples-test-support'

const PLATE_HEIGHT_MM = 3000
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
