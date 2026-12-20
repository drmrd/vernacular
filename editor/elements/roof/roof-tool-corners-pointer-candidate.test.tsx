import { describe, expect, it } from 'vitest'
import {
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  ROOF_PLACED,
  TOO_FEW_CORNERS,
  inOrder,
  mountInCorners,
  press,
  pressAll,
} from './roof-tool-corners-test-support'
import { inMillimeters, liveRegionText, roofCorners } from './roof-tool-plan-test-support'
import { planNotice } from './roof-tool-test-support'

// A press 40 mm inside the south face of the house, which snaps to the face at y = -100.
const PRESSED_NEAR_FACE = { x: 1000, y: -60 }
const ON_FACE = { x: 1000, y: -100 }
const STEP_MM = 100

describe('Enter with the Roof tool in Corners after corners set with the pointer', () => {
  it('closes the outline on the last corner pressed and places the roof', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])

    await press('Enter')

    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(mounted.roofs().map(roofCorners)).toEqual([
      inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD]),
    ])
    expect(liveRegionText()).toBe(ROOF_PLACED)
    expect(mounted.outlineCorners()).toBeNull()
  })

  it('refuses two corners as Enter does after two corners set with Enter', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND])

    await press('Enter')

    expect(planNotice()).toBe(TOO_FEW_CORNERS)
    expect(liveRegionText()).toBe(TOO_FEW_CORNERS)
    expect(mounted.roofs()).toEqual([])
    expect(mounted.dispatched()).toEqual([])
  })
})

describe('the first arrow key with the Roof tool in Corners after a corner set with the pointer', () => {
  it('moves the candidate one step from the snapped corner, not from the pointer', async () => {
    const mounted = await mountInCorners()
    mounted.pressAt(PRESSED_NEAR_FACE)

    await press('ArrowRight')

    const moved = { x: ON_FACE.x + STEP_MM, y: ON_FACE.y }
    expect(mounted.candidate()).toEqual(moved)
    expect(liveRegionText()).toBe(`Candidate at ${moved.x}, ${moved.y}`)
    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(inOrder([ON_FACE, moved]))
  })

  it('moves the candidate one step from a corner whose press closed a refused outline', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_FIRST])
    expect(planNotice()).toBe(TOO_FEW_CORNERS)

    await press('ArrowRight')

    const moved = { x: OPEN_FIRST.x + STEP_MM, y: OPEN_FIRST.y }
    expect(mounted.candidate()).toEqual(moved)
    expect(liveRegionText()).toBe(`Candidate at ${moved.x}, ${moved.y}`)
    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(
      inOrder([OPEN_FIRST, OPEN_SECOND, moved]),
    )
  })
})
