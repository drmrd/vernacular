import { describe, expect, it } from 'vitest'
import {
  CORNER_REMOVED,
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  mountInCorners,
  press,
  setCornerAt,
  setCornersAt,
  type Mounted,
} from './roof-tool-corners-test-support'
import { liveRegionText } from './roof-tool-plan-test-support'

// Open ground north of the roof placed on the three corners above, where nothing snaps.
const NEXT_CORNER = { x: 10000, y: 6000 }
const HELD_REPEATS = 4

async function placeRoofOnThreeCorners(mounted: Mounted): Promise<void> {
  await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])
  await press('Enter')
  expect(mounted.roofs()).toHaveLength(1)
}

function expectOnlyThePlacedRoof({ roofs, dispatched }: Mounted): void {
  expect(roofs()).toHaveLength(1)
  expect(dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
}

describe('Backspace with the Roof tool in Corners after a roof is placed', () => {
  it('removes the corner set with Enter and keeps the placed roof', async () => {
    const mounted = await mountInCorners()
    await placeRoofOnThreeCorners(mounted)
    await setCornerAt(mounted, NEXT_CORNER)

    await press('Backspace')

    expectOnlyThePlacedRoof(mounted)
    expect(liveRegionText()).toBe(CORNER_REMOVED)
  })

  it('removes the corner set by the pointer and keeps the placed roof', async () => {
    const mounted = await mountInCorners()
    await placeRoofOnThreeCorners(mounted)
    mounted.pressAt(NEXT_CORNER)

    await press('Backspace')

    expectOnlyThePlacedRoof(mounted)
    expect(liveRegionText()).toBe(CORNER_REMOVED)
  })

  it('keeps the placed roof when the key is held past the last corner', async () => {
    const mounted = await mountInCorners()
    await placeRoofOnThreeCorners(mounted)
    await setCornerAt(mounted, NEXT_CORNER)

    await press('Backspace')
    await press('Backspace', HELD_REPEATS, { repeat: true })

    expectOnlyThePlacedRoof(mounted)
  })

  it('keeps the placed roof when the key is held after a corner set by the pointer', async () => {
    const mounted = await mountInCorners()
    await placeRoofOnThreeCorners(mounted)
    mounted.pressAt(NEXT_CORNER)

    await press('Backspace')
    await press('Backspace', HELD_REPEATS, { repeat: true })

    expectOnlyThePlacedRoof(mounted)
  })
})
