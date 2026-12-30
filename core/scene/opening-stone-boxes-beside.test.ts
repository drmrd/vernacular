import { describe, expect, it } from 'vitest'
import { openingStoneBoxes, openingStoneChoice } from '../index'
import {
  LINTEL,
  PLAIN,
  PLAIN_SITE,
  SILL,
  SILL_ONLY,
  WINDOW,
  beside,
  between,
  expectStonesOfCase,
  neighbor,
  type Case,
} from './opening-stone-boxes-test-support'

const TURNED = { along: { x: 0, y: 1 }, normal: { x: -1, y: 0 } }

const DOOR = { type: 'single-swing-door', sillHeight: 0, height: 2032 }
const HIGH_WINDOW = { sillHeight: 2250, height: 150 }
const LOW_WINDOW = { sillHeight: 190, height: 500 }

const BESIDE_ANOTHER_OPENING: readonly Case[] = [
  {
    name: 'a gap of 60 after it',
    site: beside(neighbor(1060)),
    ...between([-550, 530], [-600, 530]),
  },
  {
    name: 'a gap of 60 before it',
    site: beside(neighbor(-1060)),
    ...between([-530, 550], [-530, 600]),
  },
  { name: 'voids that touch', site: beside(neighbor(1000)), ...between([-550, 500], [-600, 500]) },
  {
    name: 'a neighbor on each side',
    site: beside(neighbor(1060), neighbor(-1080)),
    ...between([-540, 530], [-540, 530]),
  },
  {
    name: 'two neighbors on one side, of which the nearer one counts for each part',
    site: beside(neighbor(1080), neighbor(1040, { sillHeight: 2150, height: 200 })),
    ...between([-550, 540], [-600, 520]),
  },
  {
    name: 'a neighbor level with the lintel only',
    site: beside(neighbor(1060, { sillHeight: 2150, height: 200 })),
    ...between([-550, 550], [-600, 530]),
  },
  {
    name: 'a neighbor level with the sill only',
    site: beside(neighbor(1060, { sillHeight: 700, height: 150 })),
    ...between([-550, 530], [-600, 600]),
  },
  {
    name: 'a lower door beside it, whose own lintel would be level with the lintel',
    site: beside(neighbor(1060, { sillHeight: 0, height: 2032 })),
    ...between([-550, 530], [-600, 530]),
  },
  {
    name: 'a window with a higher bottom, whose own sill would be level with the sill',
    site: beside(neighbor(1060, { sillHeight: 950 })),
    ...between([-550, 530], [-600, 530]),
  },
  {
    name: 'a window whose own sill would lie above the sill',
    site: beside(neighbor(1060, { sillHeight: 1050 })),
    ...between([-550, 550], [-600, 530]),
  },
  {
    name: 'a door whose lintel only just reaches the lintel',
    site: beside(neighbor(1060, { sillHeight: 0, height: 1910 })),
    ...between([-550, 530], [-600, 530]),
  },
  {
    name: 'a neighbor whose taller stored lintel would be level with the lintel',
    site: beside(
      neighbor(1060, { sillHeight: 0, height: 1850, lintel: { kind: 'stone', height: 300 } }),
    ),
    ...between([-550, 530], [-600, 530]),
  },
  {
    name: 'a neighbor whose taller stored sill would be level with the sill',
    site: beside(neighbor(1060, { sillHeight: 1100, sill: { kind: 'stone', height: 250 } })),
    ...between([-550, 530], [-600, 530]),
  },
  {
    name: 'a neighbor with no sill and no lintel, whose void is level with neither stone',
    site: beside(
      neighbor(1060, {
        sillHeight: 950,
        height: 1082,
        sill: { kind: 'none' },
        lintel: { kind: 'none' },
      }),
    ),
    ...PLAIN,
  },
  {
    name: 'a neighbor whose lintel would be level with the sill',
    site: beside(neighbor(1060, { sillHeight: 0, height: 700 })),
    ...between([-550, 530], [-600, 600]),
  },
  {
    name: 'a neighbor level with neither stone',
    site: beside(neighbor(1060, { sillHeight: 0, height: 500 })),
    ...PLAIN,
  },
  {
    name: 'a neighbor whose lintel of the registry height reaches the sill',
    site: beside(neighbor(1060, { sillHeight: 0, height: 600 })),
    ...between([-550, 530], [-600, 600]),
  },
  {
    name: 'a neighbor whose lower stored lintel stops below the sill',
    site: beside(
      neighbor(1060, { sillHeight: 0, height: 600, lintel: { kind: 'stone', height: 150 } }),
    ),
    ...PLAIN,
  },
  {
    name: 'a neighbor whose lintel is stored as none, below the sill',
    site: beside(neighbor(1060, { sillHeight: 0, height: 700, lintel: { kind: 'none' } })),
    ...PLAIN,
  },
  {
    name: 'a neighbor with a curved head, which gets no lintel below the sill',
    site: beside(neighbor(1060, { type: 'arched-window', sillHeight: 0, height: 700 })),
    ...PLAIN,
  },
  {
    name: 'a neighbor whose sill would be level with the lintel',
    site: beside(neighbor(1060, { sillHeight: 2350, height: 50 })),
    ...between([-550, 550], [-600, 530]),
  },
  {
    name: 'a neighbor whose sill is stored as none, above the lintel',
    site: beside(neighbor(1060, { sillHeight: 2350, height: 50, sill: { kind: 'none' } })),
    ...PLAIN,
  },
  {
    name: 'a door beside a high window, whose sill would be level with the lintel',
    opening: DOOR,
    choice: openingStoneChoice({ ...WINDOW, ...DOOR }, true),
    site: beside(neighbor(1060, HIGH_WINDOW)),
    lintel: { ...LINTEL, along: [-600, 530], up: [2032, 2235] },
  },
  {
    name: 'a high window beside a door, whose lintel would be level with the sill',
    opening: HIGH_WINDOW,
    choice: SILL_ONLY,
    site: beside(neighbor(-1060, DOOR)),
    sill: { ...SILL, along: [-530, 550], up: [2115, 2250] },
  },
  {
    name: 'a low window, with a sill beside it that would be level with its lintel',
    opening: LOW_WINDOW,
    site: beside(neighbor(1100)),
    sill: { ...SILL, up: [55, 190] },
    lintel: { ...LINTEL, along: [-600, 550], up: [690, 893] },
  },
  {
    name: 'a low window beside it, whose lintel meets a sill that already ends halfway',
    site: beside(neighbor(-1100, LOW_WINDOW)),
    ...PLAIN,
  },
  { name: 'a neighbor too far to meet a stone', site: beside(neighbor(2000)), ...PLAIN },
  {
    name: 'a turned wall, with the neighbor along it',
    opening: TURNED,
    site: beside(neighbor(0, { ...TURNED, center: { x: 3000, y: 1060 } })),
    ...between([-550, 530], [-600, 530]),
  },
]

describe('the stones of an opening beside another opening', () => {
  it.each(BESIDE_ANOTHER_OPENING)('are shaped for $name', expectStonesOfCase)

  it('end the lintel of a door and the sill of a high window at one point of the wall', () => {
    const door = { ...WINDOW, ...DOOR }
    const highWindow = neighbor(1060, HIGH_WINDOW)

    const [lintel] = openingStoneBoxes(door, openingStoneChoice(door, true), {
      ...PLAIN_SITE,
      ...beside(highWindow),
    })
    const [sill] = openingStoneBoxes(highWindow, SILL_ONLY, { ...PLAIN_SITE, ...beside(door) })

    expect(door.center.x + (lintel?.along.max ?? Number.NaN)).toBeCloseTo(3530)
    expect(highWindow.center.x + (sill?.along.min ?? Number.NaN)).toBeCloseTo(3530)
  })
})
