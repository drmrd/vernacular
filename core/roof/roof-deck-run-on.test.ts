import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { porchRoof } from '../porch/porch-roof'
import { createRoof } from './create-roof'
import { joinedSamplePorch, sampleFloor } from './joined-roof-samples-test-support'
import { roofBody, type RoofBody } from './roof-body'
import { runOnDistance } from './run-on-distance'
import { gambrelDeckRoof, mansardDeckRoof } from './two-plane-roof-samples-test-support'

const FLOOR = sampleFloor('ground', 0)
const TOLERANCE_DIGITS = 6
const SHED_DEPTH_MM = 2000
const FAR_SIDE_MM = 8000
const DECK_HEIGHT_MM = 5000
const BREAK_DISTANCE_MM = 1000
const LOWER_PLANE_MEETING_MM = 625

function bodyOf(roof: Roof | undefined): RoofBody {
  if (roof === undefined) throw new Error('expected a roof')
  return roofBody(roof, FLOOR)
}

interface ShedSlope {
  /** The height of the shed at its top edge, on the south wall of the house. */
  atWall: number
  pitch: number
}

/**
 * A porch-like shed, 2 m wide, in front of the south wall of a decked sample. It rises north to its
 * abutting edge on y = 0, so y in from the wall it stands, carried on, at atWall + pitch * y.
 */
function shedInFront({ atWall, pitch }: ShedSlope): RoofBody {
  const west = 4000
  const east = 6000
  return bodyOf(
    createRoof({
      id: 'shed',
      edges: [
        { id: 'south', start: { x: west, y: -SHED_DEPTH_MM }, kind: 'eave' },
        { id: 'east', start: { x: east, y: -SHED_DEPTH_MM }, kind: 'gable' },
        { id: 'north', start: { x: east, y: 0 }, kind: 'abutting' },
        { id: 'west', start: { x: west, y: 0 }, kind: 'gable' },
      ],
      pitch,
      overhang: 0,
      rakeOverhang: 0,
      plateHeight: atWall - pitch * SHED_DEPTH_MM,
    }),
  )
}

/*
 * With y the distance in from the south wall, the lower south plane of the house stands at
 * 3000 + 2y up to the break at y = 1000, where the deck takes over level at 5000.
 */
describe.each([
  { name: 'a decked mansard', house: bodyOf(mansardDeckRoof()) },
  { name: 'a decked gambrel', house: bodyOf(gambrelDeckRoof()) },
])('the run-on of a porch roof against $name', ({ house }) => {
  it.each([
    ['at the height of the deck', DECK_HEIGHT_MM, 0.25],
    ['above the deck', 5500, 0.25],
    ['above the deck and steep', 5200, 1],
  ])(
    'reaches the far side of the house when the shed stands %s at the wall',
    (_place, atWall, pitch) => {
      const distance = runOnDistance(shedInFront({ atWall, pitch }), 'north', house)

      expect(Number.isFinite(distance)).toBe(true)
      expect(distance).toBeCloseTo(FAR_SIDE_MM, TOLERANCE_DIGITS)
    },
  )

  it('ends on the lower plane when a lower shed meets it below the break, not on the deck', () => {
    // 4000 + 0.4 y = 3000 + 2y at y = 625.
    const distance = runOnDistance(shedInFront({ atWall: 4000, pitch: 0.4 }), 'north', house)

    expect(distance).toBeCloseTo(LOWER_PLANE_MEETING_MM, TOLERANCE_DIGITS)
  })

  it('ends at the break when a shed steeper than the lower plane only touches the break', () => {
    // 4000 + y is above the lower plane before y = 1000 and above the deck after it.
    const distance = runOnDistance(shedInFront({ atWall: 4000, pitch: 1 }), 'north', house)

    expect(distance).toBeCloseTo(BREAK_DISTANCE_MM, TOLERANCE_DIGITS)
  })

  it('gives a finite distance for a hipped porch roof whose level ridge lies on the deck', () => {
    // The porch is 6 m wide, so its ridge runs level at 4250 + 3000 / 4 = 5000 from y = 1000 on.
    const porch = bodyOf(porchRoof(joinedSamplePorch({ plateHeight: 4250 })))
    const distance = runOnDistance(porch, 'north', house)

    expect(Number.isFinite(distance)).toBe(true)
    expect(distance).toBeGreaterThanOrEqual(0)
    expect(distance).toBeLessThanOrEqual(FAR_SIDE_MM)
  })
})
