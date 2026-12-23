import { describe, expect, it } from 'vitest'
import { SAMPLE_BAY_OUTER_CORNERS, southBay } from '../bay/bay-house-test-support'
import { planBoundsOf, type PlanBounds } from '../geometry/plan-bounds'
import type { Point } from '../model/types'
import { bayKind } from './bay-kind'
import { bayNodesOfHouse } from './bay-scene-node-test-support'

const TOLERANCE_MM = 50
// The house wall is 150 thick, so the open stretch of the sample bay is the strip from
// (2800, -75) to (5200, 75) where the wall is left out.
const [placed] = bayNodesOfHouse(southBay())
// Wider than its wall, so the bay is set aside with its mark from end to end of the wall.
const [setAside] = bayNodesOfHouse(southBay({ width: 9000 }))

function rectAround(center: Point, halfWidth: number, halfHeight: number): PlanBounds {
  return planBoundsOf([
    { x: center.x - halfWidth, y: center.y - halfHeight },
    { x: center.x + halfWidth, y: center.y + halfHeight },
  ]) as PlanBounds
}

describe('the plan hit of a bay that is built', () => {
  it('is on its open stretch, on both faces of the host wall', () => {
    expect(bayKind.hitTest(placed!, { x: 4000, y: 60 }, TOLERANCE_MM)).not.toBeNull()
    expect(bayKind.hitTest(placed!, { x: 4000, y: -60 }, TOLERANCE_MM)).not.toBeNull()
    expect(bayKind.hitTest(placed!, { x: 2850, y: 0 }, TOLERANCE_MM)).not.toBeNull()
  })

  it('is not on the floor inside the bay, which belongs to the room', () => {
    expect(bayKind.hitTest(placed!, { x: 4000, y: -300 }, TOLERANCE_MM)).toBeNull()
    expect(bayKind.hitTest(placed!, { x: 3600, y: -500 }, TOLERANCE_MM)).toBeNull()
  })

  it('is not on the wall beside its open stretch', () => {
    expect(bayKind.hitTest(placed!, { x: 1000, y: 0 }, TOLERANCE_MM)).toBeNull()
    expect(bayKind.hitTest(placed!, { x: 6500, y: 0 }, TOLERANCE_MM)).toBeNull()
  })
})

describe('the marquee test of a bay that is built', () => {
  it('crosses a rectangle that reaches into its open stretch', () => {
    expect(bayKind.crossesRect(placed!, rectAround({ x: 4000, y: 0 }, 100, 40))).toBe(true)
  })

  it('does not cross a rectangle that lies on the floor inside the bay', () => {
    expect(bayKind.crossesRect(placed!, rectAround({ x: 4000, y: -300 }, 200, 100))).toBe(false)
  })

  it('does not cross a rectangle on the wall beside the bay', () => {
    expect(bayKind.crossesRect(placed!, rectAround({ x: 1000, y: 0 }, 300, 40))).toBe(false)
  })
})

describe('the bounds of a bay that is built', () => {
  it('hold the open stretch and the outer face of every facet', () => {
    const bounds = bayKind.bounds(placed!)

    const reached = planBoundsOf([
      ...SAMPLE_BAY_OUTER_CORNERS,
      { x: 2800, y: 75 },
      { x: 5200, y: 75 },
    ]) as PlanBounds
    expect(bounds.min.x).toBeLessThanOrEqual(reached.min.x)
    expect(bounds.min.y).toBeLessThanOrEqual(reached.min.y)
    expect(bounds.max.x).toBeGreaterThanOrEqual(reached.max.x)
    expect(bounds.max.y).toBeGreaterThanOrEqual(reached.max.y)
  })
})

describe('the plan hit of a bay that is set aside', () => {
  it('is on its mark along the wall, so that it can still be selected', () => {
    expect(setAside!.fits).toBe(false)
    expect(bayKind.hitTest(setAside!, { x: 4000, y: 0 }, TOLERANCE_MM)).not.toBeNull()
    expect(bayKind.crossesRect(setAside!, rectAround({ x: 1000, y: 0 }, 100, 40))).toBe(true)
  })

  it('has bounds that hold its mark', () => {
    const bounds = bayKind.bounds(setAside!)

    expect(bounds.min.x).toBeLessThanOrEqual(0)
    expect(bounds.max.x).toBeGreaterThanOrEqual(8000)
    expect(bounds.min.x).toBeGreaterThanOrEqual(-150)
    expect(bounds.max.x).toBeLessThanOrEqual(8150)
  })

  it('is not on the floor away from its mark', () => {
    expect(bayKind.hitTest(setAside!, { x: 4000, y: 1000 }, TOLERANCE_MM)).toBeNull()
  })
})
