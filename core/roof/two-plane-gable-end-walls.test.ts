import { describe, expect, it } from 'vitest'
import { gableEndWalls } from './gable-end-walls'
import { roofBody } from './roof-body'
import { gambrelRoof, mansardRoof } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const PLATE_HEIGHT_MM = 3000

/** The gable-end wall runs 8000 mm; each piece is [fromMm, toMm, topAtFrom, topAtTo]. */
const GAMBREL_WALL_PIECES: [number, number, number, number][] = [
  [0, 1000, 3000, 5000],
  [1000, 4000, 5000, 6500],
  [4000, 7000, 6500, 5000],
  [7000, 8000, 5000, 3000],
]

describe('the gable-end walls of a two-plane roof', () => {
  it.each(['east', 'west'])(
    'gives the %s gable-end wall of a gambrel a five-corner top following both slopes',
    (edgeId) => {
      const walls = gableEndWalls(roofBody(gambrelRoof(), FLOOR))

      const wall = walls.find((candidate) => candidate.edgeId === edgeId)
      expect(wall?.pieces).toHaveLength(GAMBREL_WALL_PIECES.length)
      for (const [index, [fromMm, toMm, topAtFrom, topAtTo]] of GAMBREL_WALL_PIECES.entries()) {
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

  it('gives a mansard no gable-end walls', () => {
    expect(gableEndWalls(roofBody(mansardRoof(), FLOOR))).toEqual([])
  })
})
