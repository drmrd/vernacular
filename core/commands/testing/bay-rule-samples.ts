// The commands that break each bay rule on the schema fixture. The fixture's main wall is 4000
// long, with its opening from 1050 to 1950 and the main bay from 2000 to 3800, so a bay from 300
// to 900 fits. Each command adds a box bay there with one value gone wrong, because adding a bay
// runs every rule on the whole bay. The ground floor is the lowest one, so a bay on brackets
// breaks the support rule there.

import {
  SAMPLE_GLAZING,
  SAMPLE_WINDOW,
  sampleBay,
  sampleBowBay,
  sampleBoxBay,
} from '../../bay/bay-test-support'
import type { Bay, BayFacetWindow } from '../../model/bay'
import { addBay, moveBay, setBayFacetWindows } from '../handlers/bay-commands'
import { FIXTURE_IDS } from './extensions-fixture'
import { entry } from './rule-breaking-entry'

const ids = FIXTURE_IDS
const FLOOR = ids.groundFloor
const FREE_POSITION_MM = 600
const FREE_WIDTH_MM = 600
const FREE_DEPTH_MM = 400
const NARROW_WIDTH_MM = 100
const PAST_THE_END_MM = 3900
const ACROSS_THE_OPENING_MM = 1500
const WIDE_WINDOW_MM = 5000
const WINDOW_MM = 300
const PAST_THE_FACET_MM = 5000
const SHALLOW_DEPTH_MM = 100
const STEEP_SIDE_ANGLE_DEGREES = 10
const FREE_CANTED_WIDTH_MM = 1200
const SHORT_FRONT_DEPTH_MM = 700
const TOO_MANY_FACETS = 12
const DEEP_BOW_DEPTH_MM = 1000
const NO_SUCH_FACET = 9
const FRONT_FACET = 1

/** A box bay that fits on the main wall, with the given values changed. */
function freeBay(overrides: Partial<Bay> = {}): Bay {
  return sampleBoxBay({
    id: 'bay-added',
    hostWallId: ids.mainWall,
    position: FREE_POSITION_MM,
    width: FREE_WIDTH_MM,
    depth: FREE_DEPTH_MM,
    ...overrides,
  })
}

/** The free bay as a canted bay, with the given values changed. */
function freeCantedBay(overrides: Partial<Bay> = {}): Bay {
  return sampleBay({
    id: 'bay-added',
    hostWallId: ids.mainWall,
    position: FREE_POSITION_MM,
    width: FREE_CANTED_WIDTH_MM,
    depth: FREE_DEPTH_MM,
    ...overrides,
  })
}

/** A bow window that fits there, with the given values changed. */
function freeBow(overrides: Partial<Bay> = {}): Bay {
  return sampleBowBay({
    id: 'bay-added',
    hostWallId: ids.mainWall,
    position: FREE_POSITION_MM,
    width: FREE_WIDTH_MM,
    facets: [],
    ...overrides,
  })
}

/** The free bay with the given values changed on the window of its front facet. */
function bayWithAFrontWindow(window: Partial<BayFacetWindow>): Bay {
  const [first, , ...rest] = freeBay().facets ?? []
  return freeBay({ facets: [first ?? {}, { window: { ...SAMPLE_WINDOW, ...window } }, ...rest] })
}

export const BAY_RULE_SAMPLES = [
  entry('bay/id-taken', () => addBay(FLOOR, freeBay({ id: ids.mainBay }))),
  entry('bay/not-on-floor', () => moveBay(FLOOR, 'bay-nobody', FREE_POSITION_MM)),
  entry('bay/no-such-facet', () =>
    setBayFacetWindows(FLOOR, ids.mainBay, [{ facet: NO_SUCH_FACET, window: SAMPLE_WINDOW }]),
  ),
  entry('bay/facet-named-once', () =>
    setBayFacetWindows(FLOOR, ids.mainBay, [{ facet: FRONT_FACET }, { facet: FRONT_FACET }]),
  ),
  entry('bay/host-wall', () => addBay(FLOOR, freeBay({ hostWallId: 'wall-nobody' }))),
  entry('bay/on-the-wall', () => addBay(FLOOR, freeBay({ position: PAST_THE_END_MM }))),
  entry('bay/width', () => addBay(FLOOR, freeBay({ width: NARROW_WIDTH_MM }))),
  entry('bay/depth', () => addBay(FLOOR, freeBay({ depth: SHALLOW_DEPTH_MM }))),
  entry('bay/side-angle', () =>
    addBay(FLOOR, freeCantedBay({ sideAngle: STEEP_SIDE_ANGLE_DEGREES })),
  ),
  entry('bay/front', () => addBay(FLOOR, freeCantedBay({ depth: SHORT_FRONT_DEPTH_MM }))),
  entry('bay/wall-thickness', () => addBay(FLOOR, freeBay({ wallThickness: 0 }))),
  entry('bay/head-height', () => addBay(FLOOR, freeBay({ headHeight: 0 }))),
  entry('bay/facet-count', () => addBay(FLOOR, freeBow({ segments: TOO_MANY_FACETS }))),
  entry('bay/bow-depth', () => addBay(FLOOR, freeBow({ depth: DEEP_BOW_DEPTH_MM }))),
  entry('bay/clear-span', () => addBay(FLOOR, freeBay({ position: ACROSS_THE_OPENING_MM }))),
  entry('bay/window-height', () => addBay(FLOOR, bayWithAFrontWindow({ height: 0 }))),
  entry('bay/window-sill', () => addBay(FLOOR, bayWithAFrontWindow({ sillHeight: -1 }))),
  entry('bay/window-jamb', () =>
    addBay(FLOOR, freeBay({ glazing: { ...SAMPLE_GLAZING, jamb: -1 } })),
  ),
  entry('bay/window-width', () => addBay(FLOOR, bayWithAFrontWindow({ width: WIDE_WINDOW_MM }))),
  entry('bay/window-on-facet', () =>
    addBay(FLOOR, bayWithAFrontWindow({ width: WINDOW_MM, offset: PAST_THE_FACET_MM })),
  ),
  entry('bay/window-projects', () => addBay(FLOOR, bayWithAFrontWindow({ type: 'garden-window' }))),
  entry('bay/support', () => addBay(FLOOR, freeBay({ support: 'bracket' }))),
]
