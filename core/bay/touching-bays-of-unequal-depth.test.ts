import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { expandBays } from './bay-expansion'
import { houseFloor } from './bay-house-test-support'
import { SAMPLE_WINDOW, sampleBoxBay } from './bay-test-support'

// Two box bays 1800 wide touch at x = 2900 on the south wall. The west bay is 600 deep and the
// east bay is 2000 deep, so the side wall that they share is 600 long where the west bay stands
// and 1400 long beyond it. The side wall of the east bay runs from the south wall, y = 0, to
// y = -2000, so a place along it is the distance south of the wall. The side wall of the west
// bay covers the first 600 of it. The jamb of the sample window is 150.
const WEST_BAY = sampleBoxBay({ id: 'west-bay', side: 'negative', position: 2000, depth: 600 })

/** The east bay with one window in its west side, 600 wide, `offset` from the middle of 2000. */
function eastBay(offset: number): Bay {
  const side = { window: { ...SAMPLE_WINDOW, width: 600, offset } }
  return sampleBoxBay({
    id: 'east-bay',
    side: 'negative',
    position: 3800,
    depth: 2000,
    facets: [side, {}, {}],
  })
}

function eastSideWindows(bays: readonly Bay[]) {
  const { windows } = expandBays(houseFloor(bays))
  return windows.filter(({ id }) => id.startsWith('bay:east-bay:'))
}

describe('the window of the later of two touching box bays of unequal depth in their shared side', () => {
  it.each([
    // The window runs from 1200 to 1800 south of the wall, clear of the first 600.
    { offset: 500, place: 'well beyond the side wall of the shallower bay' },
    // The window runs from 600 to 1200, and meets the side wall of the shallower bay at one point.
    { offset: -100, place: 'against the end of the side wall of the shallower bay' },
  ])('stays when it stands $place', ({ offset }) => {
    const windows = eastSideWindows([WEST_BAY, eastBay(offset)])

    expect(windows.map(({ id }) => id)).toEqual(['bay:east-bay:window:0'])
    expect(windows[0]?.width).toBe(600)
    expect(windows[0]?.position).toBe(1000 + offset)
  })

  it.each([
    // The window runs from 200 to 800, so 400 of it lies along the side wall of the shallower bay.
    { offset: -500, place: 'across the end of the side wall of the shallower bay' },
    // The window runs from 0 to 600, the whole side wall of the shallower bay.
    { offset: -700, place: 'along the whole side wall of the shallower bay' },
  ])('is left out when it stands $place', ({ offset }) => {
    expect(eastSideWindows([WEST_BAY, eastBay(offset)])).toEqual([])
  })

  it('stays when its bay is the first in the record, across the side wall of the shallower bay', () => {
    const windows = eastSideWindows([eastBay(-500), WEST_BAY])

    expect(windows.map(({ id }) => id)).toEqual(['bay:east-bay:window:0'])
  })
})
