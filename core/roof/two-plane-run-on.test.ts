import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import { createRoof } from './create-roof'
import { sampleFloor } from './joined-roof-samples-test-support'
import { roofBody, type RoofBody } from './roof-body'
import { runOnDistance } from './run-on-distance'
import { gambrelRoof } from './two-plane-roof-samples-test-support'

const FLOOR = sampleFloor('ground', 0)
const TOLERANCE_DIGITS = 6
const SHED_DEPTH_MM = 2000

function bodyOf(roof: Roof): RoofBody {
  return roofBody(roof, FLOOR)
}

interface ShedSlope {
  /** The height of the shed at its top edge, on the south wall of the house. */
  atWall: number
  pitch: number
}

/**
 * A porch-like shed, 2 m wide, in front of the south wall of a two-plane sample. It rises north to
 * its abutting edge on y = 0, so y in from the wall it stands, carried on, at atWall + pitch * y.
 */
function shedInFront({ atWall, pitch }: ShedSlope): RoofBody {
  return bodyOf(
    createRoof({
      id: 'shed',
      edges: [
        { id: 'south', start: { x: 4000, y: -SHED_DEPTH_MM }, kind: 'eave' },
        { id: 'east', start: { x: 6000, y: -SHED_DEPTH_MM }, kind: 'gable' },
        { id: 'north', start: { x: 6000, y: 0 }, kind: 'abutting' },
        { id: 'west', start: { x: 4000, y: 0 }, kind: 'gable' },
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
