import { describe, expect, it } from 'vitest'
import { roofBody, roofBodyHeightAt } from '../index'
import { mansardRoof } from './two-plane-roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }
const MIDDLE_X = 5000

describe('roofBodyHeightAt for a two-plane body', () => {
  it.each([
    ['on the lower slope, 500 mm in from the eave', 500, 4000],
    ['at the break', 1000, 5000],
    ['on the upper slope, 2000 mm in from the eave', 2000, 5500],
    ['at the ridge', 4000, 6500],
  ])('is the surface height %s', (_place, y, height) => {
    const body = roofBody(mansardRoof(), FLOOR)

    expect(roofBodyHeightAt(body, { x: MIDDLE_X, y })).toBeCloseTo(height)
  })
})
