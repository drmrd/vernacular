import { describe, expect, it } from 'vitest'
import { openingStoneBoxes, openingStoneChoice } from '../index'
import type { OpeningStone, OpeningStoneChoice, OpeningStoneSite } from '../index'
import type { SillOrLintelPart } from '../registries/sills-and-lintels'
import type { OpeningSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

const WINDOW = sceneNode<OpeningSceneNode>({
  id: 'window',
  kind: 'opening',
  floorId: 'floor-1',
  type: 'double-hung-window',
  center: { x: 3000, y: 0 },
  along: { x: 1, y: 0 },
  normal: { x: 0, y: 1 },
  width: 1000,
  height: 1200,
  sillHeight: 900,
  hostThickness: 100,
  orientation: { hinge: 'start', facing: 'positive' },
  hostWallId: 'south',
})

const TURNED = { along: { x: 0, y: 1 }, normal: { x: -1, y: 0 } }

const BOTH_PARTS = openingStoneChoice(WINDOW, true)
const SILL_ONLY = openingStoneChoice({ ...WINDOW, lintel: { kind: 'none' } }, true)

const PLAIN_SITE: OpeningStoneSite = {
  side: 'right',
  reach: { min: -3000, max: 3000 },
  topMm: 2438,
  neighbors: [],
}

type Extent = readonly [number, number]

interface Box {
  along: Extent
  up: Extent
  across: Extent
}

const SILL: Box = { along: [-550, 550], up: [765, 900], across: [-90, -50] }
const LINTEL: Box = { along: [-600, 600], up: [2100, 2303], across: [-70, -50] }
const PLAIN = { sill: SILL, lintel: LINTEL }

interface Case {
  name: string
  opening?: Partial<OpeningSceneNode>
  choice?: OpeningStoneChoice
  site?: Partial<OpeningStoneSite>
  /** The expected stones; a part that is absent here is not in the result. */
  sill?: Box
  lintel?: Box
}

/** An opening of the same wall, like the window except for `changes`, at `along` from it. */
function neighbor(along: number, changes: Partial<OpeningSceneNode> = {}): OpeningSceneNode {
  return { ...WINDOW, id: `neighbor-${along}`, center: { x: 3000 + along, y: 0 }, ...changes }
}

function beside(...neighbors: OpeningSceneNode[]): Partial<OpeningStoneSite> {
  return { neighbors }
}

function between(sill: Extent, lintel: Extent): Pick<Case, 'sill' | 'lintel'> {
  return { sill: { ...SILL, along: sill }, lintel: { ...LINTEL, along: lintel } }
}

const ON_THE_WALL_FACE: readonly Case[] = [
  { name: 'on the right side of the wall', ...PLAIN },
  {
    name: 'on the left side of the wall',
    site: { side: 'left' },
    sill: { ...SILL, across: [50, 90] },
    lintel: { ...LINTEL, across: [50, 70] },
  },
  {
    name: 'on a wall 300 thick',
    opening: { hostThickness: 300 },
    sill: { ...SILL, across: [-190, -150] },
    lintel: { ...LINTEL, across: [-170, -150] },
  },
  {
    name: 'under and over a door',
    opening: { sillHeight: 0, height: 2032 },
    sill: { ...SILL, up: [-135, 0] },
    lintel: { ...LINTEL, up: [2032, 2235] },
  },
  {
    name: 'with a sill of its own three sizes and no lintel',
    choice: { sill: { height: 150, projection: 45, extension: 0 } },
    sill: { along: [-500, 500], up: [750, 900], across: [-95, -50] },
  },
  { name: 'with a sill only', choice: SILL_ONLY, sill: SILL },
  { name: 'with no stone part', choice: {} },
]

const AT_THE_ENDS_OF_THE_FACE: readonly Case[] = [
  {
    name: 'a face that ends inside both extensions',
    site: { reach: { min: -520, max: 3000 } },
    ...between([-520, 550], [-520, 600]),
  },
  {
    name: 'a face that ends at the jamb',
    site: { reach: { min: -3000, max: 500 } },
    ...between([-550, 500], [-600, 500]),
  },
  {
    name: 'a face that ends before the sill begins',
    site: { reach: { min: -3000, max: -570 } },
    lintel: { ...LINTEL, along: [-600, -570] },
  },
]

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
    name: 'a neighbor level with neither stone',
    site: beside(neighbor(1060, { sillHeight: 0, height: 700 })),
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

const UNDER_OR_OVER_ANOTHER_OPENING: readonly Case[] = [
  {
    name: 'a transom in the band of the lintel',
    site: beside(neighbor(0, { sillHeight: 2150, height: 250 })),
    sill: SILL,
  },
  {
    name: 'an opening above that covers only part of the width',
    site: beside(neighbor(700, { sillHeight: 2150, height: 250 })),
    sill: SILL,
  },
  {
    name: 'an opening below, in the band of the sill',
    site: beside(neighbor(400, { width: 400, sillHeight: 500, height: 300 })),
    lintel: LINTEL,
  },
  {
    name: 'an opening below that ends where the band of the sill begins',
    site: beside(neighbor(400, { width: 400, sillHeight: 500, height: 265 })),
    ...PLAIN,
  },
]

const UNDER_THE_WALL_TOP: readonly Case[] = [
  {
    name: 'a wall top that cuts the lintel',
    site: { topMm: 2250 },
    sill: SILL,
    lintel: { ...LINTEL, up: [2100, 2250] },
  },
  {
    name: 'a wall top that leaves half of the lintel',
    site: { topMm: 2201.5 },
    sill: SILL,
    lintel: { ...LINTEL, up: [2100, 2201.5] },
  },
  { name: 'a wall top that leaves less than half', site: { topMm: 2200 }, sill: SILL },
  { name: 'a wall top at the head', site: { topMm: 2100 }, sill: SILL },
]

function closeExtent([min, max]: Extent) {
  return { min: expect.closeTo(min) as number, max: expect.closeTo(max) as number }
}

function closeStone(part: SillOrLintelPart, box: Box): OpeningStone {
  return {
    part,
    along: closeExtent(box.along),
    up: closeExtent(box.up),
    across: closeExtent(box.across),
  }
}

/** The stones a case expects, the sill first. */
function expectedStones({ sill, lintel }: Case): OpeningStone[] {
  return [
    ...(sill ? [closeStone('sill', sill)] : []),
    ...(lintel ? [closeStone('lintel', lintel)] : []),
  ]
}

describe.each([
  ['on the face of the wall', ON_THE_WALL_FACE],
  ['at the ends of the outdoor face', AT_THE_ENDS_OF_THE_FACE],
  ['beside another opening', BESIDE_ANOTHER_OPENING],
  ['under or over another opening', UNDER_OR_OVER_ANOTHER_OPENING],
  ['under the top of the wall', UNDER_THE_WALL_TOP],
])('the stones of an opening %s', (_group, cases) => {
  it.each(cases)('are shaped for $name', (stoneCase) => {
    const { opening, choice = BOTH_PARTS, site } = stoneCase

    const stones = openingStoneBoxes({ ...WINDOW, ...opening }, choice, { ...PLAIN_SITE, ...site })

    expect(stones).toEqual(expectedStones(stoneCase))
  })
})
