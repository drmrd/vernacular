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
} from './roof-deck-lines-test-support'
import { DECK_CASES } from './two-plane-roof-deck-cases-test-support'
import { gambrelDeckRoof, mansardDeckRoof } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PROPERTY_RUNS = 200
const DECK_SEED = 20261219

describe('the lines of a decked mansard', () => {
  const { lines } = deriveRoofGeometry(mansardDeckRoof(), FLOOR)

  it('are four eaves, four lower hips, and four breaks along the deck edge', () => {
    expectSameLinesByKind(lines, DECKED_MANSARD_LINES)
  })

  it('have no ridge, since the deck is level', () => {
    expect(ofKind(lines, 'ridge')).toEqual([])
  })
})

describe('the lines of a decked gambrel', () => {
  const { lines } = deriveRoofGeometry(gambrelDeckRoof(), FLOOR)

  it('are two eaves, three rakes along each gable end, and two breaks along the deck edge', () => {
    expectSameLinesByKind(lines, DECKED_GAMBREL_LINES)
  })

  it('have no ridge, since the deck is level', () => {
    expect(ofKind(lines, 'ridge')).toEqual([])
  })
})

describe('the lines of a decked roof on each outline of the deck cases', () => {
  it.each(DECK_CASES)(
    'make every edge between the deck and a lower face a break on $name',
    (item) => {
      const { faces, lines } = deriveRoofGeometry(item.roof, FLOOR)

      expectLinesOfKindAre(lines, 'break', edgesShared([item.deck], item.lower))
      expect(ofKind(lines, 'ridge')).toEqual([])
      expectDeckEdgesOnLowerFacesAreBreaks(faces, lines)
    },
  )
})

describe('the lines of random roofs with a deck', () => {
  it(
    'name every edge between the deck and a lower face a break, never a ridge',
    () => {
      let checkedEdges = 0

      fc.assert(
        fc.property(deckRoofArbitrary, (roof) => {
          const { faces, lines } = deriveRoofGeometry(roof, FLOOR)
          const expected = deckEdgesSharedWithLowerFaces(faces)
          checkedEdges += expected.length

          expectLinesOfKindAre(lines, 'break', expected)
          expect(ofKind(lines, 'ridge')).toEqual([])
        }),
        { numRuns: PROPERTY_RUNS, seed: DECK_SEED },
      )
      expect(checkedEdges).toBeGreaterThan(0)
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})
