import { describe, expect, it } from 'vitest'
import { checkedRoof, deriveRoofGeometry } from '../index'
import type { Roof } from '../model/roof'
import { sortedCorners, type Corner } from './two-plane-roof-corners-test-support'
import { DECK_CASES } from './two-plane-roof-deck-cases-test-support'
import {
  gambrelDeckRoof,
  mansardDeckRoof,
  withoutProfile,
} from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const EAVE_OVERHANG_MM = 300
const GAMBREL_EAVE_END_COUNT = 4
/** 3000 plate + 8000 run at pitch 2 gives 11000 at the ridge; a break at 3000 + 9000 = 12000 lies above it. */
const BREAK_ABOVE_THE_RIDGE_MM = 9000

function isDeck(face: object): boolean {
  return (face as { deck?: unknown }).deck === true
}

/** The faces as sets of corners, so that the order of faces and of corners does not matter. */
function shapesOf(faces: readonly { corners: readonly Corner[] }[]): string[] {
  return faces.map(({ corners }) => JSON.stringify(sortedCorners(corners))).sort()
}

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value]
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(numbersIn)
  return []
}

describe('the lower faces of a roof with a deck', () => {
  it.each(DECK_CASES)('stop at the break and carry no tier on $name', ({ roof, lower }) => {
    const faces = deriveRoofGeometry(roof, FLOOR).faces.filter((face) => !isDeck(face))

    expect(shapesOf(faces)).toStrictEqual(shapesOf(lower.map((corners) => ({ corners }))))
    expect(faces.filter((face) => 'tier' in face)).toStrictEqual([])
  })
})

describe('the soffits, fascias, and eave ends of a roof with a deck', () => {
  it('are those of the plain hip of the same outline, pitch, and overhang', () => {
    const decked = deriveRoofGeometry(mansardDeckRoof({ overhang: EAVE_OVERHANG_MM }), FLOOR)
    const hip = deriveRoofGeometry(
      withoutProfile(mansardDeckRoof({ overhang: EAVE_OVERHANG_MM })),
      FLOOR,
    )

    expect(decked.soffits).toEqual(hip.soffits)
    expect(decked.fascias).toEqual(hip.fascias)
    expect(decked.eaveEnds).toEqual(hip.eaveEnds)
  })

  it('are those of the plain gable of the same outline when two sides are gables', () => {
    const decked = deriveRoofGeometry(gambrelDeckRoof({ overhang: EAVE_OVERHANG_MM }), FLOOR)
    const gable = deriveRoofGeometry(
      withoutProfile(gambrelDeckRoof({ overhang: EAVE_OVERHANG_MM })),
      FLOOR,
    )

    expect(decked.eaveEnds).toHaveLength(GAMBREL_EAVE_END_COUNT)
    expect(decked.eaveEnds).toEqual(gable.eaveEnds)
    expect(decked.soffits).toEqual(gable.soffits)
    expect(decked.fascias).toEqual(gable.fascias)
  })
})

/*
 * With every side an eave at pitch 2 on a plate at 3000, the lower planes meet at the ridge: the
 * long sides at y = 4000, height 3000 + 2 * 4000 = 11000. A break 9000 above the plate is at
 * 12000, above that ridge, so the deck is never the lowest plane and no deck face appears.
 */
describe('a roof whose break lies above the point where its lower slopes meet', () => {
  const highDeck = (roof: Roof): Roof => ({
    ...roof,
    profile: { breaks: [{ height: BREAK_ABOVE_THE_RIDGE_MM, pitchAbove: 0 }] },
  })
  const mansardFaces = [
    [
      { x: 0, y: 0, height: 3000 },
      { x: 10000, y: 0, height: 3000 },
      { x: 6000, y: 4000, height: 11000 },
      { x: 4000, y: 4000, height: 11000 },
    ],
    [
      { x: 10000, y: 0, height: 3000 },
      { x: 10000, y: 8000, height: 3000 },
      { x: 6000, y: 4000, height: 11000 },
    ],
    [
      { x: 10000, y: 8000, height: 3000 },
      { x: 0, y: 8000, height: 3000 },
      { x: 4000, y: 4000, height: 11000 },
      { x: 6000, y: 4000, height: 11000 },
    ],
    [
      { x: 0, y: 8000, height: 3000 },
      { x: 0, y: 0, height: 3000 },
      { x: 4000, y: 4000, height: 11000 },
    ],
  ]
  const gambrelFaces = [
    [
      { x: 0, y: 0, height: 3000 },
      { x: 10000, y: 0, height: 3000 },
      { x: 10000, y: 4000, height: 11000 },
      { x: 0, y: 4000, height: 11000 },
    ],
    [
      { x: 10000, y: 8000, height: 3000 },
      { x: 0, y: 8000, height: 3000 },
      { x: 0, y: 4000, height: 11000 },
      { x: 10000, y: 4000, height: 11000 },
    ],
  ]

  it.each([
    ['a mansard', highDeck(mansardDeckRoof()), mansardFaces],
    ['a gambrel', highDeck(gambrelDeckRoof()), gambrelFaces],
  ])('has only its lower faces and no deck, for %s', (_name, roof, expected) => {
    const geometry = deriveRoofGeometry(checkedRoof(roof), FLOOR)

    expect(shapesOf(geometry.faces)).toStrictEqual(
      shapesOf(expected.map((corners) => ({ corners }))),
    )
    expect(geometry.faces.filter(isDeck)).toStrictEqual([])
    expect(geometry.lines.filter(({ kind }) => kind === 'break')).toStrictEqual([])
    expect(numbersIn(geometry).filter((number) => !Number.isFinite(number))).toStrictEqual([])
  })
})
