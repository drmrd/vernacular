import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { porchRoof } from '../porch/porch-roof'
import { createRoof } from './create-roof'
import { joinedSamplePorch, sampleFloor } from './joined-roof-samples-test-support'
import { roofBody, type RoofBody } from './roof-body'
import { runOnDistance } from './run-on-distance'
import { gambrelRoof, mansardRoof } from './two-plane-roof-samples-test-support'

const FLOOR = sampleFloor('ground', 0)
const TOLERANCE_DIGITS = 6
const SHED_DEPTH_MM = 2000

function bodyOf(roof: Roof | undefined): RoofBody {
  if (roof === undefined) throw new Error('expected a roof')
  return roofBody(roof, FLOOR)
}

interface ShedSlope {
  /** The height of the shed at its top edge, on the south wall of the house. */
  atWall: number
  pitch: number
  /** The west and east ends of the shed along the wall. The default is 4000 to 6000. */
  across?: readonly [number, number]
}

/**
 * A porch-like shed, 2 m wide, in front of the south wall of a two-plane sample. It rises north to
 * its abutting edge on y = 0, so y in from the wall it stands, carried on, at atWall + pitch * y.
 */
function shedInFront({ atWall, pitch, across = [4000, 6000] }: ShedSlope): RoofBody {
  const [west, east] = across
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
 * 3000 + 2y and the upper south plane at 5000 + (y - 1000) / 2 = 4500 + y / 2. They meet at the
 * break: y = 1000, height 5000.
 */
describe('the run-on of a porch roof that meets a two-plane roof no higher than its break', () => {
  const gambrel = bodyOf(gambrelRoof())

  it('ends on the lower plane when the porch roof meets it below the break', () => {
    // 4000 + 0.4 y = 3000 + 2y at y = 625.
    const shed = shedInFront({ atWall: 4000, pitch: 0.4 })

    expect(runOnDistance(shed, 'north', gambrel)).toBeCloseTo(625, TOLERANCE_DIGITS)
  })

  it('ends at the break when a porch roof steeper than the upper plane only touches the break', () => {
    // 4000 + y is above the lower plane before y = 1000 and above the upper plane after it.
    const shed = shedInFront({ atWall: 4000, pitch: 1 })

    expect(runOnDistance(shed, 'north', gambrel)).toBeCloseTo(1000, TOLERANCE_DIGITS)
  })
})

describe('the run-on of a porch roof beside the end of a two-plane roof', () => {
  const NEAR_THE_WEST_END: ShedSlope = { atWall: 4000, pitch: 0.4, across: [500, 2500] }

  it('is refused on a mansard, where the shed cannot end on any plane', () => {
    const shed = shedInFront(NEAR_THE_WEST_END)

    expect(runOnDistance(shed, 'north', bodyOf(mansardRoof()))).toBeCloseTo(8000, TOLERANCE_DIGITS)
  })

  it('ends on the lower plane of a gambrel, where the gable end keeps that plane', () => {
    const shed = shedInFront(NEAR_THE_WEST_END)

    expect(runOnDistance(shed, 'north', bodyOf(gambrelRoof()))).toBeCloseTo(625, TOLERANCE_DIGITS)
  })

  it('ends on the same plane of a gambrel with an overhang as without one', () => {
    const shed = shedInFront(NEAR_THE_WEST_END)
    const overhanging = bodyOf(gambrelRoof({ overhang: 300 }))

    expect(runOnDistance(shed, 'north', overhanging)).toBeCloseTo(625, TOLERANCE_DIGITS)
  })
})

describe('the run-on of a porch roof that stands above the break of a two-plane roof', () => {
  const gambrel = bodyOf(gambrelRoof())
  const mansard = bodyOf(mansardRoof())

  it('ends where the porch roof meets the upper plane', () => {
    // 5250 + y / 4 = 4500 + y / 2 at y = 3000, height 6000.
    const shed = shedInFront({ atWall: 5250, pitch: 0.25 })

    expect(runOnDistance(shed, 'north', gambrel)).toBeCloseTo(3000, TOLERANCE_DIGITS)
  })

  it('ends where the level ridge of a hipped porch roof meets the upper plane of a mansard', () => {
    // The porch is 6 m wide, so its ridge runs level at 4750 + 3000 / 4 = 5500 from y = 1000 on,
    // and 5500 = 4500 + y / 2 at y = 2000.
    const porch = bodyOf(porchRoof(joinedSamplePorch({ plateHeight: 4750 })))

    expect(runOnDistance(porch, 'north', mansard)).toBeCloseTo(2000, TOLERANCE_DIGITS)
  })

  it('reaches the far side of the house when the porch roof clears the break and is steeper than the upper plane', () => {
    // 4200 + y is above the lower plane before y = 1200 and above the upper plane from y = 600 on,
    // so it is above the house all the way to the north wall.
    const shed = shedInFront({ atWall: 4200, pitch: 1 })

    expect(runOnDistance(shed, 'north', gambrel)).toBeCloseTo(8000, TOLERANCE_DIGITS)
  })
})
