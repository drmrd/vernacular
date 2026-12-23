import { describe, expect, it } from 'vitest'
import type { Bay, BayFacetWindow } from '../model/bay'
import type { Opening } from '../model/types'
import { expandBays } from './bay-expansion'
import { houseFloor, southBay } from './bay-house-test-support'
import { SAMPLE_WINDOW, sampleBoxBay } from './bay-test-support'

const FRONT = 1
/** 600 times the square root of 2: the length of each side of the sample bay. */
const SIDE_MM = 848.528

function windowsOf(bay: Bay): readonly Opening[] {
  return expandBays(houseFloor([bay])).windows
}

/** The window that the front facet, 1200 long with a jamb of 150, gives for this setting. */
function frontWindow(setting: Partial<BayFacetWindow>): Opening | undefined {
  const [window] = windowsOf(
    southBay({ facets: [{}, { window: { ...SAMPLE_WINDOW, ...setting } }, {}] }),
  )
  return window
}

function expectWidthAndPlace(window: Opening | undefined, width: number, position: number): void {
  expect(window?.width).toBeCloseTo(width, 2)
  expect(window?.position).toBeCloseTo(position, 2)
}

describe('the windows of a bay', () => {
  it('stand one on each facet with a setting, with its type, height, and sill', () => {
    const windows = windowsOf(southBay())

    expect(windows.map(({ id, hostWallId }) => [id, hostWallId])).toEqual([
      ['bay:bay-1:window:0', 'bay:bay-1:facet:0'],
      ['bay:bay-1:window:1', 'bay:bay-1:facet:1'],
      ['bay:bay-1:window:2', 'bay:bay-1:facet:2'],
    ])
    for (const window of windows) expect(window).toMatchObject(SAMPLE_WINDOW)
  })

  it('fill their facet less the jamb at each end when the setting has no width', () => {
    const [west, front, east] = windowsOf(southBay())

    expectWidthAndPlace(front, 900, 600)
    expectWidthAndPlace(west, SIDE_MM - 300, SIDE_MM / 2)
    expectWidthAndPlace(east, SIDE_MM - 300, SIDE_MM / 2)
  })

  it('keep the jamb of the default window of the bay', () => {
    const windows = windowsOf(southBay({ glazing: { ...SAMPLE_WINDOW, jamb: 100 } }))

    expectWidthAndPlace(windows[FRONT], 1000, 600)
  })

  it('keep a jamb of 150 on a bay with no default window', () => {
    const { glazing, ...bare } = southBay()

    expect(glazing?.jamb).toBe(150)
    expectWidthAndPlace(windowsOf(bare)[FRONT], 900, 600)
  })

  it('leave a facet with no setting blank, and one with no entry', () => {
    const setting = { window: { ...SAMPLE_WINDOW } }
    const { facets, ...noFacets } = southBay()

    expect(facets).toHaveLength(3)
    expect(windowsOf(noFacets)).toEqual([])
    expect(windowsOf(southBay({ facets: [{}, setting] })).map(({ id }) => id)).toEqual([
      'bay:bay-1:window:1',
    ])
  })

  it('come from the entries of the facets that the bay has, and not from one beyond them', () => {
    const setting = { window: { ...SAMPLE_WINDOW } }

    expect(windowsOf(southBay({ facets: [{}, {}, {}, setting] }))).toEqual([])
  })
})

describe('a window with a width of its own', () => {
  it('stands in the middle of its facet with no offset', () => {
    expectWidthAndPlace(frontWindow({ width: 500 }), 500, 600)
  })

  it('stands at its offset from the middle, toward the end of the wall when it is positive', () => {
    expectWidthAndPlace(frontWindow({ width: 500, offset: 120 }), 500, 720)
    expectWidthAndPlace(frontWindow({ width: 500, offset: -120 }), 500, 480)
  })

  it('is moved and keeps its width when its offset takes it past a jamb', () => {
    // The front is 1200 long: with a jamb of 150, a window of 500 has its middle at 400 to 800.
    expectWidthAndPlace(frontWindow({ width: 500, offset: 450 }), 500, 800)
    expectWidthAndPlace(frontWindow({ width: 500, offset: -450 }), 500, 400)
  })

  it('is narrowed to what the jambs leave when it is wider, whatever its offset', () => {
    expectWidthAndPlace(frontWindow({ width: 1100, offset: 100 }), 900, 600)
  })
})

describe('a window on a facet that is too short for one', () => {
  // The sides of a box bay are as long as the bay is deep, and the least window is 50 wide.
  it('is left out, and the windows of the other facets stay', () => {
    const windows = windowsOf(sampleBoxBay({ side: 'negative', depth: 340 }))

    expect(windows.map(({ id }) => id)).toEqual(['bay:bay-1:window:1'])
  })

  it('stands on a facet that leaves just the least width between its jambs', () => {
    const [side] = windowsOf(sampleBoxBay({ side: 'negative', depth: 350 }))

    expect(side?.id).toBe('bay:bay-1:window:0')
    expect(side?.width).toBeCloseTo(50, 6)
  })
})

describe('a casement window of a bay', () => {
  const casement = { window: { ...SAMPLE_WINDOW, type: 'casement-window' } }

  it.each(['positive', 'negative'] as const)(
    'opens outward on every facet of a bay on the %s side',
    (side) => {
      const windows = windowsOf(southBay({ side, facets: [casement, casement, casement] }))

      expect(windows.map(({ orientation }) => orientation.facing)).toEqual([side, side, side])
    },
  )
})

describe('two box bays that touch and share a side wall', () => {
  // Each is 1800 wide. The west bay ends at 2900, where the east bay starts.
  const westBay = sampleBoxBay({ id: 'west-bay', side: 'negative', position: 2000 })
  const eastBay = sampleBoxBay({ id: 'east-bay', side: 'negative', position: 3800 })

  function windowIds(bays: readonly Bay[]): string[] {
    return expandBays(houseFloor(bays)).windows.map(({ id }) => id)
  }

  it.each([
    {
      first: 'west',
      bays: [westBay, eastBay],
      withWindows: ['west-bay:window:0', 'west-bay:window:1', 'west-bay:window:2'],
      without: ['east-bay:window:1', 'east-bay:window:2'],
    },
    {
      first: 'east',
      bays: [eastBay, westBay],
      withWindows: ['east-bay:window:0', 'east-bay:window:1', 'east-bay:window:2'],
      without: ['west-bay:window:0', 'west-bay:window:1'],
    },
  ])(
    'have one window in that wall, of the $first bay when it is the first in the record',
    ({ bays, withWindows, without }) => {
      expect(windowIds(bays)).toEqual([...withWindows, ...without].map((id) => `bay:${id}`))
    },
  )

  it('have the window of the later bay in that wall when the first bay has none there', () => {
    const window = { window: { ...SAMPLE_WINDOW } }
    const blankToTheEast = { ...westBay, facets: [window, window, {}] }

    expect(windowIds([blankToTheEast, eastBay])).toEqual([
      'bay:west-bay:window:0',
      'bay:west-bay:window:1',
      'bay:east-bay:window:0',
      'bay:east-bay:window:1',
      'bay:east-bay:window:2',
    ])
  })

  it('keep all their windows when they stand apart', () => {
    expect(windowIds([westBay, { ...eastBay, position: 5000 }])).toHaveLength(6)
  })

  it('keep all their windows when they are canted and touch at one point only', () => {
    const west = southBay({ id: 'west-bay', position: 1500 })
    const east = southBay({ id: 'east-bay', position: 3900 })

    expect(windowIds([west, east])).toHaveLength(6)
  })
})
