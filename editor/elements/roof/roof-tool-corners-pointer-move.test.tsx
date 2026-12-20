import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import {
  CORNER_REMOVED,
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  TOO_FEW_CORNERS,
  inOrder,
  mountInCorners,
  press,
  pressAll,
} from './roof-tool-corners-test-support'
import { inMillimeters, liveRegionText, roofCorners } from './roof-tool-plan-test-support'
import { planNotice } from './roof-tool-test-support'

// Two corners on open ground south of the invented house, whose south face lies on y = -100.
const SOUTH_WEST = { x: -800, y: -2000 }
const SOUTH_EAST = { x: 1500, y: -2000 }
// 110 mm south of that face and 163 mm from the house corner at (-100, -100), so the pointer snaps
// to the side of the face. The corner lies 120 mm from there, which a second snap would take.
const BY_THE_FACE = { x: 20, y: -210 }
const ON_THE_FACE = { x: 20, y: -100 }

/** A point off every candidate step that a press takes for `corner`, whose catch radius is 150 mm. */
function besideCorner({ x, y }: Point): Point {
  return { x: x + 90, y }
}

describe('Enter with the Roof tool in Corners after a pointer move', () => {
  it('sets the next corner at the pointer, and the next Enter closes the outline there', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND])
    mounted.moveTo(OPEN_THIRD)

    await press('Enter')

    expect(mounted.roofs()).toEqual([])
    await press('Enter')
    expect(mounted.roofs().map(roofCorners)).toEqual([
      inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD]),
    ])
  })

  it('sets the snapped corner under the pointer, not a corner a second snap would take', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [SOUTH_WEST, SOUTH_EAST])
    mounted.moveTo(BY_THE_FACE)

    await press('Enter')

    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(
      inOrder([SOUTH_WEST, SOUTH_EAST, ON_THE_FACE, ON_THE_FACE]),
    )
  })
})

describe('Enter with the Roof tool in Corners after a pointer move near a corner that closes', () => {
  it.each([
    ['first', OPEN_FIRST],
    ['last', OPEN_THIRD],
  ])('closes the outline on the %s corner, as a press there does', async (_which, corner) => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])
    await press('ArrowUp', 5)
    mounted.moveTo(besideCorner(corner))

    await press('Enter')

    expect(mounted.roofs().map(roofCorners)).toEqual([
      inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD]),
    ])
    expect(mounted.candidate()).toEqual(corner)
  })

  it('refuses two corners on the first one, as a press there does', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND])
    await press('ArrowUp', 5)
    mounted.moveTo(besideCorner(OPEN_FIRST))

    await press('Enter')

    expect(planNotice()).toBe(TOO_FEW_CORNERS)
    expect(mounted.candidate()).toEqual(OPEN_FIRST)
  })
})

describe('Backspace with the Roof tool in Corners after a pointer move', () => {
  it('draws the outline through the corners left to the pointer, where Enter sets the next', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND])
    mounted.moveTo(OPEN_THIRD)

    await press('Backspace')

    expect(liveRegionText()).toBe(CORNER_REMOVED)
    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(inOrder([OPEN_FIRST, OPEN_THIRD]))
    await press('Enter')
    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(
      inOrder([OPEN_FIRST, OPEN_THIRD, OPEN_THIRD]),
    )
  })
})
