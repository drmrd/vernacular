import { describe, expect, it } from 'vitest'
import {
  planBoundsContain,
  planBoundsOf,
  requiredPlanBounds,
  unionOfPlanBounds,
} from './plan-bounds'

describe('planBoundsOf', () => {
  it('gives the smallest box around the points', () => {
    expect(
      planBoundsOf([
        { x: 100, y: -50 },
        { x: -200, y: 400 },
        { x: 300, y: 25 },
      ]),
    ).toEqual({ min: { x: -200, y: -50 }, max: { x: 300, y: 400 } })
  })

  it('gives null for no points', () => {
    expect(planBoundsOf([])).toBeNull()
  })
})

describe('requiredPlanBounds', () => {
  it('gives the smallest box around the points', () => {
    expect(
      requiredPlanBounds([
        { x: 0, y: 0 },
        { x: 4000, y: 3000 },
      ]),
    ).toEqual({ min: { x: 0, y: 0 }, max: { x: 4000, y: 3000 } })
  })

  it('throws for no points', () => {
    expect(() => requiredPlanBounds([])).toThrow()
  })
})

describe('unionOfPlanBounds', () => {
  it('gives the box around every box', () => {
    expect(
      unionOfPlanBounds([
        { min: { x: 0, y: 0 }, max: { x: 100, y: 100 } },
        { min: { x: -50, y: 20 }, max: { x: 40, y: 500 } },
        { min: { x: 10, y: 10 }, max: { x: 900, y: 60 } },
      ]),
    ).toEqual({ min: { x: -50, y: 0 }, max: { x: 900, y: 500 } })
  })

  it('gives null for an empty list', () => {
    expect(unionOfPlanBounds([])).toBeNull()
  })
})

describe('planBoundsContain', () => {
  const outer = { min: { x: 0, y: 0 }, max: { x: 1000, y: 1000 } }

  it('is true when the inner box lies inside the outer one', () => {
    expect(planBoundsContain(outer, { min: { x: 100, y: 100 }, max: { x: 900, y: 900 } })).toBe(
      true,
    )
  })

  it('is true when the inner box shares edges with the outer one', () => {
    expect(planBoundsContain(outer, outer)).toBe(true)
  })

  it('is false when one side of the inner box sticks out', () => {
    expect(planBoundsContain(outer, { min: { x: 100, y: 100 }, max: { x: 1001, y: 900 } })).toBe(
      false,
    )
  })
})
