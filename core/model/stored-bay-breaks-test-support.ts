// The bays that a stored project can hold although a bay rule refuses them. Each takes the place
// of the fixture's ground floor bays. The main wall is 4000 long with a door from 1050 to 1950,
// so a bay from 300 to 900 fits. The ground floor is the lowest one.

import { FIXTURE_DOOR_TYPE, FIXTURE_IDS } from '../commands/testing/extensions-fixture'
import {
  SAMPLE_GLAZING,
  SAMPLE_WINDOW,
  sampleBay,
  sampleBowBay,
  sampleBoxBay,
} from '../bay/bay-test-support'
import type { Bay, BayFacetWindow } from './bay'
import { createOpening, createWall } from './factories'
import { groundFloorOf, storedBreak, type StoredBreak } from './stored-break-test-support'

const ADDED = 'bay-added'
const FREE_POSITION_MM = 600
const FREE_WIDTH_MM = 600
const FREE_DEPTH_MM = 400
const OVER_THE_FREE_BAY_MM = 700
const UNDER_THE_DOOR_MM = 2900
const NARROW_WIDTH_MM = 100
const PAST_THE_END_MM = 3900
const JOINT_IN_THE_BAY_MM = 500
const WIDE_WINDOW_MM = 5000
const WINDOW_MM = 300
const PAST_THE_FACET_MM = 5000
const SHALLOW_DEPTH_MM = 100
// 400 mm deeper than the other side of a box 600 wide, so the front stands at 33.7 degrees.
const SKEWED_END_DEPTH_MM = 800
const STEEP_SIDE_ANGLE_DEGREES = 10
const FREE_CANTED_WIDTH_MM = 1200
const SHORT_FRONT_DEPTH_MM = 700
const TOO_MANY_FACETS = 12
const DEEP_BOW_DEPTH_MM = 1000
const WALL_STUB_MM = 2000

function onTheMainWall(width: number) {
  return { id: ADDED, hostWallId: FIXTURE_IDS.mainWall, position: FREE_POSITION_MM, width }
}

/** A box bay that fits on the main wall, with the given values changed. */
function freeBay(overrides: Partial<Bay> = {}): Bay {
  return sampleBoxBay({ ...onTheMainWall(FREE_WIDTH_MM), depth: FREE_DEPTH_MM, ...overrides })
}

function freeCantedBay(overrides: Partial<Bay>): Bay {
  return sampleBay({ ...onTheMainWall(FREE_CANTED_WIDTH_MM), depth: FREE_DEPTH_MM, ...overrides })
}

function freeBow(overrides: Partial<Bay>): Bay {
  return sampleBowBay({ ...onTheMainWall(FREE_WIDTH_MM), facets: [], ...overrides })
}

/** The bay as a file from elsewhere can store it, with no facet count. It is drawn with five. */
export function withoutFacetCount(bow: Bay): Bay {
  const stored = { ...bow }
  delete stored.segments
  return stored
}

/** The free bay with the given values changed on the window of its front facet. */
function frontWindow(window: Partial<BayFacetWindow>): Bay {
  const [first, , ...rest] = freeBay().facets ?? []
  return freeBay({ facets: [first ?? {}, { window: { ...SAMPLE_WINDOW, ...window } }, ...rest] })
}

/** One break on the ground floor, whose only bays are the ones given. */
function bayBreak<Name extends StoredBreak['rule']>(
  rule: Name,
  what: string,
  ...bays: Bay[]
): StoredBreak<Name> {
  return storedBreak(rule, what, {
    change: (project) => {
      groundFloorOf(project).bays = bays
    },
    elements: [{ kind: 'bay', id: bays[0]?.id ?? ADDED }],
  })
}

const BAY_SIZE_BREAKS = [
  bayBreak('bay/id-taken', 'two bays with one id', freeBay(), freeBay({ side: 'negative' })),
  bayBreak('bay/host-wall', 'a bay on no wall', freeBay({ hostWallId: 'wall-nobody' })),
  bayBreak(
    'bay/on-the-wall',
    'a bay past the end of its wall',
    freeBay({ position: PAST_THE_END_MM }),
  ),
  bayBreak('bay/width', 'a bay too narrow', freeBay({ width: NARROW_WIDTH_MM })),
  bayBreak('bay/depth', 'a bay too shallow', freeBay({ depth: SHALLOW_DEPTH_MM })),
  bayBreak(
    'bay/depth',
    'a bay whose second side is too shallow',
    freeBay({ endDepth: SHALLOW_DEPTH_MM }),
  ),
  bayBreak(
    'bay/front',
    'a bay whose front is skewed too far',
    freeBay({ endDepth: SKEWED_END_DEPTH_MM }),
  ),
  bayBreak(
    'bay/side-angle',
    'a canted bay with sides too flat',
    freeCantedBay({ sideAngle: STEEP_SIDE_ANGLE_DEGREES }),
  ),
  bayBreak(
    'bay/front',
    'a canted bay with no front left',
    freeCantedBay({ depth: SHORT_FRONT_DEPTH_MM }),
  ),
  bayBreak('bay/wall-thickness', 'bay walls of no thickness', freeBay({ wallThickness: 0 })),
  bayBreak('bay/head-height', 'a bay head at the floor', freeBay({ headHeight: 0 })),
  bayBreak('bay/facet-count', 'a bow with twelve facets', freeBow({ segments: TOO_MANY_FACETS })),
  bayBreak('bay/bow-depth', 'a bow deeper than its arc', freeBow({ depth: DEEP_BOW_DEPTH_MM })),
  bayBreak(
    'bay/bow-depth',
    'a bow deeper than its arc that stores no facet count',
    withoutFacetCount(freeBow({ depth: DEEP_BOW_DEPTH_MM })),
  ),
  bayBreak('bay/support', 'an oriel on the lowest floor', freeBay({ support: 'bracket' })),
]

const BAY_WINDOW_BREAKS = [
  bayBreak('bay/window-height', 'a bay window of no height', frontWindow({ height: 0 })),
  bayBreak('bay/window-sill', 'a bay window sill below the floor', frontWindow({ sillHeight: -1 })),
  bayBreak(
    'bay/window-jamb',
    'a negative bay window jamb',
    freeBay({ glazing: { ...SAMPLE_GLAZING, jamb: -1 } }),
  ),
  bayBreak(
    'bay/window-width',
    'a window wider than its facet',
    frontWindow({ width: WIDE_WINDOW_MM }),
  ),
  bayBreak(
    'bay/window-on-facet',
    'a window off its facet',
    frontWindow({ width: WINDOW_MM, offset: PAST_THE_FACET_MM }),
  ),
  bayBreak(
    'bay/window-projects',
    'a projecting window in a bay',
    frontWindow({ type: 'garden-window' }),
  ),
]

/** A wall that joins the main wall inside the stretch a bay takes up. */
const BAY_ACROSS_A_WALL_END = storedBreak('bay/clear-span', 'a wall that joins inside a bay', {
  change: (project) => {
    const floor = groundFloorOf(project)
    floor.bays = [freeBay()]
    const start = { x: JOINT_IN_THE_BAY_MM, y: 0 }
    const end = { x: JOINT_IN_THE_BAY_MM, y: -WALL_STUB_MM }
    floor.walls.push(createWall(start, end, { id: 'wall-stub' }))
  },
  elements: [{ kind: 'bay', id: ADDED }],
})

/** Two bays from 300 to 900 and from 400 to 1000 of the main wall, on the same side of it. */
const TWO_BAYS_IN_ONE_PLACE = storedBreak('bay/clear-span', 'two bays that overlap on one wall', {
  change: (project) => {
    const over = freeBay({ id: 'bay-over', position: OVER_THE_FREE_BAY_MM })
    groundFloorOf(project).bays = [freeBay(), over]
  },
  elements: [
    { kind: 'bay', id: ADDED },
    { kind: 'bay', id: 'bay-over' },
  ],
})

/** A door from 2450 to 3350 over a box bay from 2600 to 3200, with the free bay clear of it. */
const DOOR_ON_ONE_OF_TWO_BAYS = storedBreak('opening/no-overlap', 'a door on one of two bays', {
  change: (project) => {
    const floor = groundFloorOf(project)
    const door = { type: FIXTURE_DOOR_TYPE, hostWallId: FIXTURE_IDS.mainWall }
    floor.bays = [freeBay({ id: 'bay-clear' }), freeBay({ position: UNDER_THE_DOOR_MM })]
    floor.openings.push(createOpening({ ...door, id: 'door-added', position: UNDER_THE_DOOR_MM }))
  },
  elements: [
    { kind: 'opening', id: 'door-added' },
    { kind: 'bay', id: ADDED },
  ],
})

export const STORED_BAY_BREAKS = [
  ...BAY_SIZE_BREAKS,
  ...BAY_WINDOW_BREAKS,
  BAY_ACROSS_A_WALL_END,
  TWO_BAYS_IN_ONE_PLACE,
  DOOR_ON_ONE_OF_TWO_BAYS,
]
