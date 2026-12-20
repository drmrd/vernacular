import { describe, expect, it } from 'vitest'
import { roofBody, roofBodyHeightAt } from '../index'
import { gableEndWalls } from './gable-end-walls'
import { DECK_CASES } from './two-plane-roof-deck-cases-test-support'
import { gambrelDeckRoof, mansardDeckRoof } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PLATE_HEIGHT_MM = 3000
const DECK_HEIGHT_MM = 5000

describe('roofBodyHeightAt for a decked mansard', () => {
  it.each([
    ['on the lower slope, 500 mm in from the eave', { x: 5000, y: 500 }, 4000],
    ['exactly on the south deck edge', { x: 5000, y: 1000 }, DECK_HEIGHT_MM],
    ['exactly on the east deck edge', { x: 9000, y: 4000 }, DECK_HEIGHT_MM],
    ['exactly on a deck corner', { x: 1000, y: 1000 }, DECK_HEIGHT_MM],
    ['on the deck, 1000 mm in from its south edge', { x: 5000, y: 2000 }, DECK_HEIGHT_MM],
    ['on the deck at the middle of the roof', { x: 5000, y: 4000 }, DECK_HEIGHT_MM],
    ['on the lower slope of the north eave', { x: 5000, y: 7500 }, 4000],
    ['on the lower slope of the east eave', { x: 9500, y: 4000 }, 4000],
    ['on the plate at the eave', { x: 5000, y: 0 }, PLATE_HEIGHT_MM],
  ])('is the surface height %s', (_place, point, height) => {
    const body = roofBody(mansardDeckRoof(), FLOOR)

    expect(roofBodyHeightAt(body, point)).toBeCloseTo(height)
  })

  it('is undefined outside the footprint', () => {
    const body = roofBody(mansardDeckRoof(), FLOOR)

    expect(roofBodyHeightAt(body, { x: -100, y: 4000 })).toBeUndefined()
  })
})

describe('roofBodyHeightAt for a decked gambrel', () => {
  it.each([
    ['on the lower slope, 500 mm in from the south eave', { x: 5000, y: 500 }, 4000],
    ['exactly on the south deck edge', { x: 5000, y: 1000 }, DECK_HEIGHT_MM],
    ['on the deck at the middle of the roof', { x: 5000, y: 4000 }, DECK_HEIGHT_MM],
    ['on the deck beside the gable end', { x: 100, y: 4000 }, DECK_HEIGHT_MM],
    ['exactly on the north deck edge', { x: 5000, y: 7000 }, DECK_HEIGHT_MM],
    ['on the lower slope, 500 mm in from the north eave', { x: 5000, y: 7500 }, 4000],
  ])('is the surface height %s', (_place, point, height) => {
    const body = roofBody(gambrelDeckRoof(), FLOOR)

    expect(roofBodyHeightAt(body, point)).toBeCloseTo(height)
  })
})

/** The gable-end wall runs 8000 mm; each piece is [fromMm, toMm, topAtFrom, topAtTo]. */
const DECKED_GAMBREL_WALL_PIECES: [number, number, number, number][] = [
  [0, 1000, PLATE_HEIGHT_MM, DECK_HEIGHT_MM],
  [1000, 7000, DECK_HEIGHT_MM, DECK_HEIGHT_MM],
  [7000, 8000, DECK_HEIGHT_MM, PLATE_HEIGHT_MM],
]

describe('the gable-end walls of a decked roof', () => {
  it.each(['east', 'west'])(
    'gives the %s gable-end wall of a decked gambrel a top that rises, runs level, and falls',
    (edgeId) => {
      const walls = gableEndWalls(roofBody(gambrelDeckRoof(), FLOOR))

      const wall = walls.find((candidate) => candidate.edgeId === edgeId)
      expect(wall?.pieces).toHaveLength(DECKED_GAMBREL_WALL_PIECES.length)
      for (const [
        index,
        [fromMm, toMm, topAtFrom, topAtTo],
      ] of DECKED_GAMBREL_WALL_PIECES.entries()) {
        const piece = wall?.pieces[index]
        expect(piece?.fromMm).toBeCloseTo(fromMm)
        expect(piece?.toMm).toBeCloseTo(toMm)
        expect(piece?.topAtFrom).toBeCloseTo(topAtFrom)
        expect(piece?.topAtTo).toBeCloseTo(topAtTo)
        expect(piece?.bottomAtFrom).toBeCloseTo(PLATE_HEIGHT_MM)
        expect(piece?.bottomAtTo).toBeCloseTo(PLATE_HEIGHT_MM)
      }
    },
  )

  it('gives a decked mansard with one gable side the same wall top on that side', () => {
    const item = DECK_CASES.find(({ name }) => name === 'a mansard with a gable on its east side')
    const walls = gableEndWalls(roofBody(item?.roof ?? mansardDeckRoof(), FLOOR))

    expect(walls.map(({ edgeId }) => edgeId)).toEqual(['east'])
    const tops = walls[0]?.pieces.map(({ fromMm, topAtFrom }) => [fromMm, topAtFrom])
    expect(tops).toEqual([
      [0, PLATE_HEIGHT_MM],
      [1000, DECK_HEIGHT_MM],
      [7000, DECK_HEIGHT_MM],
    ])
  })

  it('gives a decked mansard no gable-end walls', () => {
    expect(gableEndWalls(roofBody(mansardDeckRoof(), FLOOR))).toEqual([])
  })
})
