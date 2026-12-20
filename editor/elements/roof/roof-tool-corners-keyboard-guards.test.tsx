import { describe, expect, it } from 'vitest'
import {
  CORNER_SET,
  OPEN_FIRST,
  OPEN_SECOND,
  mountInCorners,
  press,
  pressLeavesDefault,
  setCornerAt,
  setCornersAt,
} from './roof-tool-corners-test-support'
import { liveRegionText } from './roof-tool-plan-test-support'

describe('Enter with the Roof tool in Corners and no active floor', () => {
  it('sets no corner, shows no outline, and adds no roof', async () => {
    const mounted = await mountInCorners({ activeFloorId: null })
    await press('ArrowRight', 5)

    await press('Enter')

    expect(liveRegionText()).not.toContain(CORNER_SET)
    await press('ArrowRight')
    expect(mounted.outlineCorners()).toBeNull()
    await press('Enter')
    expect(mounted.roofs()).toEqual([])
    expect(mounted.dispatched()).toEqual([])
  })
})

describe('the default action of the keys of the Roof tool in Corners', () => {
  it('is prevented when an arrow key moves the candidate', async () => {
    await mountInCorners()

    expect(await pressLeavesDefault('ArrowRight')).toBe(false)
  })

  it('is prevented when Enter sets a corner', async () => {
    const mounted = await mountInCorners()
    await setCornerAt(mounted, OPEN_FIRST)
    await press('ArrowRight', 5)

    expect(await pressLeavesDefault('Enter')).toBe(false)
  })

  it('is prevented when Backspace removes a corner', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])

    expect(await pressLeavesDefault('Backspace')).toBe(false)
  })
})
