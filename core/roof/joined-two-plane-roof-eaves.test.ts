import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import { fasciasOn, joinedEavesOf, soffitsOn } from './joined-roof-eaves-test-support'
import { hasVertexNear, oneStory } from './joined-roof-samples-test-support'
import { crossWingRoof, gambrelRoof } from './two-plane-roof-samples-test-support'

/*
 * The wing has pitch 1 and its plate at 5800, so with a 300 mm overhang the top of its fascia is
 * at 5500, and its soffit is 200 mm lower at 5300. The upper south plane of the gambrel stands at
 * 5000 + (y - 1000) / 2, so it reaches the soffit at y = 1600 and the top of the fascia at
 * y = 2000. The lower plane, extended past the break at 5000, would reach them at y = 1150 and
 * y = 1250.
 */
const WING_PLATE_HEIGHT_MM = 5800
const WING_OVERHANG_MM = 300
const FASCIA_TOP_MM = 5500
const SOFFIT_HEIGHT_MM = 5300
const WING_SOUTH_Y_MM = -2000
const FASCIA_END_Y_MM = 2000
const SOFFIT_END_Y_MM = 1600

const SIDES_OF_WING = [
  { edgeId: 'west', wallX: 2000, eaveX: 1700 },
  { edgeId: 'east', wallX: 8000, eaveX: 8300 },
]

describe('the boxed eaves of a gable wing that meets a gambrel above the break', () => {
  const wing = {
    ...crossWingRoof(),
    plateHeight: WING_PLATE_HEIGHT_MM,
    overhang: WING_OVERHANG_MM,
  }
  const eaves = joinedEavesOf(oneStory([gambrelRoof(), wing]), wing.id)

  it.each(SIDES_OF_WING)(
    'runs the $edgeId fascia on until the upper plane covers its top',
    ({ edgeId, eaveX }) => {
      const fascias = fasciasOn(eaves.fascias, edgeId)

      expect(fascias).toHaveLength(1)
      const [fascia] = fascias
      expect(fascia?.top).toBeCloseTo(FASCIA_TOP_MM)
      const ends = [fascia?.from, fascia?.to].sort((a, b) => (a?.y ?? 0) - (b?.y ?? 0))
      expect(ends[0]?.x).toBeCloseTo(eaveX)
      expect(ends[0]?.y).toBeCloseTo(WING_SOUTH_Y_MM)
      expect(ends[1]?.x).toBeCloseTo(eaveX)
      expect(ends[1]?.y).toBeCloseTo(FASCIA_END_Y_MM)
    },
  )

  it.each(SIDES_OF_WING)(
    'runs the $edgeId soffit on until the upper plane reaches it',
    ({ edgeId, wallX, eaveX }) => {
      const soffits = soffitsOn(eaves, edgeId)

      expect(soffits).toHaveLength(1)
      expect(soffits[0]?.height).toBeCloseTo(SOFFIT_HEIGHT_MM)
      const corners = soffits[0]?.corners ?? []
      expect(polygonArea(corners)).toBeCloseTo(
        WING_OVERHANG_MM * (SOFFIT_END_Y_MM - WING_SOUTH_Y_MM),
      )
      expect(hasVertexNear(corners, { x: eaveX, y: SOFFIT_END_Y_MM })).toBe(true)
      expect(hasVertexNear(corners, { x: wallX, y: SOFFIT_END_Y_MM })).toBe(true)
    },
  )
})
