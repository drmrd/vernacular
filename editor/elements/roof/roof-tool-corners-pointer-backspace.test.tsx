import { describe, expect, it } from 'vitest'
import {
  CORNER_REMOVED,
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  inOrder,
  mountInCorners,
  press,
  pressAll,
} from './roof-tool-corners-test-support'
import { liveRegionText } from './roof-tool-plan-test-support'

describe('Backspace with the Roof tool in Corners after corners set with the pointer', () => {
  it('draws the outline through the corners left to the last corner pressed', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])

    await press('Backspace')

    expect(liveRegionText()).toBe(CORNER_REMOVED)
    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(
      inOrder([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD]),
    )
  })

  it('lets Enter set the next corner where the outline ends', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])
    await press('Backspace')

    await press('Enter')

    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(
      inOrder([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD, OPEN_THIRD]),
    )
  })

  it('draws the outline from the corner left to the point that closed a refused outline', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_FIRST])

    await press('Backspace')

    expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(inOrder([OPEN_FIRST, OPEN_FIRST]))
  })
})
