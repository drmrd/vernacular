import { describe, expect, it } from 'vitest'
import { roofBody, roofBodyHeightAt } from '../index'
import { mansardRoof } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }

describe('roofBodyHeightAt for a two-plane body', () => {
  it.each([
    ['on the lower slope, 500 mm in from the eave', { x: 5000, y: 500 }, 4000],
    ['at the break', { x: 5000, y: 1000 }, 5000],
    ['on the upper slope, 2000 mm in from the eave', { x: 5000, y: 2000 }, 5500],
    ['at the ridge', { x: 5000, y: 4000 }, 6500],
    ['on the lower slope of the north eave', { x: 5000, y: 7500 }, 4000],
    ['on the lower slope of the east eave', { x: 9500, y: 4000 }, 4000],
  ])('is the surface height %s', (_place, point, height) => {
    const body = roofBody(mansardRoof(), FLOOR)

    expect(roofBodyHeightAt(body, point)).toBeCloseTo(height)
  })

  it('is undefined outside the footprint', () => {
    const body = roofBody(mansardRoof(), FLOOR)

    expect(roofBodyHeightAt(body, { x: -100, y: 4000 })).toBeUndefined()
  })
})
