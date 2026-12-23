import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { ROOF_PLACED, pressAll } from './roof-tool-corners-test-support'
import {
  axisRectangle,
  inMillimeters,
  liveRegionText,
  roofCorners,
} from './roof-tool-plan-test-support'
import { armRoofTool, cantedBayWalls, mountRoofTool, planNotice } from './roof-tool-test-support'

// Open ground east of the invented house, where nothing snaps.
const FIRST: Point = { x: 10000, y: 1000 }
// Level with the first corner, so a rectangle between the two has no depth.
const LEVEL_WITH_FIRST: Point = { x: 14000, y: 1000 }
const OPPOSITE: Point = { x: 14000, y: 4000 }
const INSIDE_FIRST: Point = { x: 11000, y: 2000 }
const INSIDE_OPPOSITE: Point = { x: 13000, y: 3000 }

async function mountInRectangle() {
  const mounted = mountRoofTool({ walls: cantedBayWalls() })
  await armRoofTool()
  return mounted
}

describe('the Roof tool in Rectangle, beside its Corners shape', () => {
  it('places a hip roof on the rectangle of two presses and says so', async () => {
    const mounted = await mountInRectangle()
    pressAll(mounted, [FIRST, OPPOSITE])

    const [roof, ...others] = mounted.roofs()
    expect(others).toEqual([])
    expect(roof?.outline.map(({ kind }) => kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
    expect(inMillimeters(roofCorners(roof!))).toEqual(axisRectangle(FIRST, OPPOSITE))
    expect(liveRegionText()).toBe(ROOF_PLACED)
  })

  it('says that no roof fits a rectangle with no depth, and places nothing', async () => {
    const mounted = await mountInRectangle()
    pressAll(mounted, [FIRST, LEVEL_WITH_FIRST])

    expect(mounted.roofs()).toEqual([])
    expect(planNotice()).toBe('No roof fits that rectangle')
  })

  it('places a second roof on a rectangle inside the first', async () => {
    const mounted = await mountInRectangle()
    pressAll(mounted, [FIRST, OPPOSITE, INSIDE_FIRST, INSIDE_OPPOSITE])

    expect(mounted.roofs()).toHaveLength(2)
    expect(planNotice()).toBeNull()
  })

  it('says that a roof covers the same rectangle drawn again, and places no second roof', async () => {
    const mounted = await mountInRectangle()
    pressAll(mounted, [FIRST, OPPOSITE, FIRST, OPPOSITE])

    expect(mounted.roofs()).toHaveLength(1)
    expect(planNotice()).toBe('A roof already covers that rectangle')
  })
})
