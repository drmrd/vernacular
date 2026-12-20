import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { deriveRoofGeometry } from '../index'
import { expectSameLinesByKind, ofKind } from './joined-roof-lines-test-support'
import { SLOW_PROPERTY_TIMEOUT_MS, deckRoofArbitrary } from './roof-arbitraries-test-support'
import {
  DECKED_GAMBREL_LINES,
  DECKED_MANSARD_LINES,
  deckEdgesSharedWithLowerFaces,
  edgesShared,
  expectDeckEdgesOnLowerFacesAreBreaks,
  expectLinesOfKindAre,
  expectNoLineInsideADeck,
  joinedGeometryAmong,
} from './roof-deck-lines-test-support'
import { DECK_CASES } from './two-plane-roof-deck-cases-test-support'
import {
  crossWingRoof,
  gambrelDeckRoof,
  mansardDeckRoof,
} from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PROPERTY_RUNS = 200
const DECK_SEED = 20261219
const WING_ENDING_ON_THE_DECK_MM = 3500
const WING_THROUGH_THE_DECK_MM = 9000

describe('the lines of a decked roof joined with no other roof', () => {
  it('are four eaves, four lower hips, and four breaks on a mansard, with no ridge', () => {
    const { lines } = joinedGeometryAmong([mansardDeckRoof()])

    expectSameLinesByKind(lines, DECKED_MANSARD_LINES)
    expect(ofKind(lines, 'ridge')).toEqual([])
  })

  it('are two eaves, six rakes, and two breaks on a gambrel, with no ridge', () => {
    const { lines } = joinedGeometryAmong([gambrelDeckRoof()])

    expectSameLinesByKind(lines, DECKED_GAMBREL_LINES)
    expect(ofKind(lines, 'ridge')).toEqual([])
  })

  it.each(DECK_CASES)(
    'make every edge between the deck and a lower face a break on $name',
    (item) => {
      const { faces, lines } = joinedGeometryAmong([item.roof])

      expectLinesOfKindAre(lines, 'break', edgesShared([item.deck], item.lower))
      expect(ofKind(lines, 'ridge')).toEqual([])
      expectDeckEdgesOnLowerFacesAreBreaks(faces, lines)
    },
  )
})

describe('no line lies inside the deck of a roof', () => {
  it.each(DECK_CASES)('derived alone, $name', (item) => {
    const { faces, lines } = deriveRoofGeometry(item.roof, FLOOR)

    expect(faces.filter(({ deck }) => deck === true)).toHaveLength(1)
    expectNoLineInsideADeck(faces, lines)
  })

  it.each(DECK_CASES)('derived joined with no other roof, $name', (item) => {
    const { faces, lines } = joinedGeometryAmong([item.roof])

    expectNoLineInsideADeck(faces, lines)
  })
})

describe.each([
  { name: 'ends on the deck', northY: WING_ENDING_ON_THE_DECK_MM },
  { name: 'runs through the deck and out the north side', northY: WING_THROUGH_THE_DECK_MM },
])('a decked mansard joined with a gable wing that $name', ({ northY }) => {
  const { faces, lines } = joinedGeometryAmong([mansardDeckRoof(), crossWingRoof({ northY })])

  it('makes each edge between a deck piece and a lower face a break and nothing else', () => {
    expectDeckEdgesOnLowerFacesAreBreaks(faces, lines)
  })

  it('has no ridge and no line inside a deck piece', () => {
    expect(ofKind(lines, 'ridge')).toEqual([])
    expectNoLineInsideADeck(faces, lines)
  })
})

describe('the lines of random roofs with a deck, joined with no other roof', () => {
  it(
    'name every edge between the deck and a lower face a break, never a ridge',
    () => {
      let checkedEdges = 0

      fc.assert(
        fc.property(deckRoofArbitrary, (roof) => {
          const { faces, lines } = joinedGeometryAmong([roof])
          const expected = deckEdgesSharedWithLowerFaces(faces)
          checkedEdges += expected.length

          expectLinesOfKindAre(lines, 'break', expected)
          expect(ofKind(lines, 'ridge')).toEqual([])
          expectNoLineInsideADeck(faces, lines)
        }),
        { numRuns: PROPERTY_RUNS, seed: DECK_SEED },
      )
      expect(checkedEdges).toBeGreaterThan(0)
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})
