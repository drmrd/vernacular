import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { expandBays } from './bay-expansion'
import { drawnBays } from './bay-placement'
import { houseFloor, southBay } from './bay-house-test-support'
import { sampleBoxBay } from './bay-test-support'

// A file that another program wrote can hold two bays with one id. The first one in the record is
// drawn and the later ones are set aside, as the commands change only the first.
const FIRST = southBay({ id: 'twin', position: 1500 })
const ON_THE_SAME_WALL = southBay({ id: 'twin', position: 6000 })
const ON_ANOTHER_WALL = sampleBoxBay({
  id: 'twin',
  hostWallId: 'east',
  side: 'negative',
  position: 3000,
})

const LATER_BAYS: [string, Bay][] = [
  ['on the same wall, clear of the first', ON_THE_SAME_WALL],
  ['on another wall', ON_ANOTHER_WALL],
]

describe.each(LATER_BAYS)('two bays with one id, the later one %s', (_, later) => {
  const floor = houseFloor([FIRST, later])

  it('draws the first and gives its facets, windows, and open stretch once', () => {
    const { walls, windows, openStretches } = expandBays(floor)

    expect(walls.map(({ id }) => id)).toEqual([
      'bay:twin:facet:0',
      'bay:twin:facet:1',
      'bay:twin:facet:2',
    ])
    expect(windows.map(({ id }) => id)).toEqual([
      'bay:twin:window:0',
      'bay:twin:window:1',
      'bay:twin:window:2',
    ])
    expect([...openStretches]).toEqual([['south', [{ from: 300, to: 2700 }]]])
    expect(drawnBays(floor)).toEqual([FIRST])
  })

  it('sets the later one aside, under the id that the two share', () => {
    expect(expandBays(floor).setAsideBayIds).toEqual(['twin'])
    expect(deriveFloorPlanGeometry(floor).setAside.bayIds).toEqual(['twin'])
  })

  it('grows the room into the first bay only', () => {
    const { rooms } = deriveFloorPlanGeometry(floor)

    // The four corners of the house and the four that the one bay adds.
    expect(rooms.map(({ polygon }) => polygon.length)).toEqual([8])
  })
})
