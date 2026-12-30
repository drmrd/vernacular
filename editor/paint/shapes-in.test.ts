import { describe, expect, it } from 'vitest'
import { CEILING, WALLS } from '../plan/finish-areas-section-fixtures-test-support'
import type { CeilingPlan } from './ceiling-plan'
import { shapesIn, startingShapes } from './finish-area-shapes'

const NO_PLACE = 'The walls here leave no place for this shape.'

const ceilingShapesUnder = (ceiling: CeilingPlan) =>
  shapesIn(startingShapes('room-ceiling'), { faces: WALLS, ceiling })

describe('shapesIn', () => {
  it('gives no reason to a shape that makes a part, and keeps the order of the shapes', () => {
    const shapes = ceilingShapesUnder(CEILING)

    expect(shapes.map(({ id }) => id)).toEqual(['border', 'divide-ceiling', 'panel'])
    expect(shapes.map(({ unavailableReason }) => unavailableReason)).toEqual([
      undefined,
      undefined,
      undefined,
    ])
  })

  it('gives the reason to a shape that makes no part, and to that shape alone', () => {
    const [border, divide] = ceilingShapesUnder({ ...CEILING, walls: [] })

    expect(divide?.unavailableReason).toBe(NO_PLACE)
    expect(border?.unavailableReason).toBeUndefined()
  })
})
