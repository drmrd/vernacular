import { describe, expect, it } from 'vitest'
import { addBay, setBayFacetWindows } from '../commands/handlers/bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from '../commands/handlers/bay-commands-test-support'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Bay, BayFacetWindow } from '../model/bay'
import type { Floor, Wall } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { expandBays } from './bay-expansion'
import { facetLengths } from './bay-facets'
import { HOUSE_WALL_THICKNESS_MM, houseFloor, southBay } from './bay-house-test-support'
import { BAY_MESSAGES } from './bay-messages'
import { FACE_PAST_MITER_MM, threeFacetMiterFloors } from './bay-miter-test-support'
import { SAMPLE_GLAZING, SAMPLE_WINDOW, sampleBoxBay } from './bay-test-support'
import { facetClearSpan } from './bay-window-rules'

const GLAZING_JAMB_MM = SAMPLE_GLAZING.jamb
const POSITION_DIGITS = 2
/** Solid stone with plaster: 316 mm in all, where the thickness stored on the wall says 150. */
const STONE_PROFILE = 'solid-masonry-stone'
const STONE_PROFILE_THICKNESS_MM = 316
const THICK_CANTED_WALL_MM = 450
const THICK_BOX_WALL_MM = 400
const THICK_HOUSE_WALL_MM = 400
const THIN_FACET_WALL_MM = 100

interface Case {
  name: string
  bay: Bay
  /** What differs on the host wall from a wall of the house, 150 mm thick. */
  host: Partial<Wall>
  facetThickness: number
  hostThickness: number
  /** Which of the four corners set back past the jamb of the glazing, from the wall start. */
  pastTheJamb: boolean[]
}

const thickCantedBay: Case = {
  name: 'a canted bay of thick facet walls, at its front corners',
  bay: southBay({ sideAngle: 75, depth: 900, wallThickness: THICK_CANTED_WALL_MM }),
  host: {},
  facetThickness: THICK_CANTED_WALL_MM,
  hostThickness: HOUSE_WALL_THICKNESS_MM,
  pastTheJamb: [false, true, true, false],
}

const thickBoxBay: Case = {
  name: 'a box bay of thick facet walls, at its front corners',
  bay: sampleBoxBay({ side: 'negative', depth: 600, wallThickness: THICK_BOX_WALL_MM }),
  host: {},
  facetThickness: THICK_BOX_WALL_MM,
  hostThickness: HOUSE_WALL_THICKNESS_MM,
  pastTheJamb: [false, true, true, false],
}

const boxBayOnStone: Case = {
  name: 'a box bay on a host wall as thick as its construction profile, at the host wall',
  bay: sampleBoxBay({ side: 'negative', depth: 600, wallThickness: HOUSE_WALL_THICKNESS_MM }),
  host: { constructionProfile: STONE_PROFILE },
  facetThickness: HOUSE_WALL_THICKNESS_MM,
  hostThickness: STONE_PROFILE_THICKNESS_MM,
  pastTheJamb: [true, false, false, true],
}

const cantedBayOnStone: Case = {
  name: 'a 45 degree canted bay of thin walls on a construction profile, at the host wall',
  bay: southBay({ wallThickness: THIN_FACET_WALL_MM }),
  host: { constructionProfile: STONE_PROFILE },
  facetThickness: THIN_FACET_WALL_MM,
  hostThickness: STONE_PROFILE_THICKNESS_MM,
  pastTheJamb: [true, false, false, true],
}

const unequalSides: Case = {
  name: 'a canted bay of 30 and 80 degree sides on a thick wall, on its steeper side alone',
  bay: southBay({ sideAngle: 30, endSideAngle: 80, depth: 900 }),
  host: { thickness: THICK_HOUSE_WALL_MM },
  facetThickness: THICK_HOUSE_WALL_MM,
  hostThickness: THICK_HOUSE_WALL_MM,
  pastTheJamb: [false, false, true, true],
}

const CASES = [thickCantedBay, thickBoxBay, boxBayOnStone, cantedBayOnStone, unequalSides]

function floorOf({ bay, host }: Pick<Case, 'bay' | 'host'>): Floor {
  const floor = houseFloor([bay])
  const [south, ...others] = floor.walls
  return { ...floor, walls: [{ ...south!, ...host }, ...others] }
}

/** Passes when each window fills its facet less the jambs at the two ends of that facet. */
function expectJambs(floor: Floor, bay: Bay, cornerJambs: readonly number[]): void {
  const windows = expandBays(floor).windows

  expect(windows).toHaveLength(3)
  facetLengths(bay).forEach((length, index) => {
    const [start, end] = [cornerJambs[index]!, cornerJambs[index + 1]!]
    const width = length - start - end

    expect(windows[index]?.width, `width on facet ${index}`).toBeCloseTo(width, POSITION_DIGITS)
    expect(windows[index]?.position, `middle on facet ${index}`).toBeCloseTo(
      start + width / 2,
      POSITION_DIGITS,
    )
  })
}

/**
 * Where the mitered corners of the shorter face of a facet wall stand, measured along its
 * centerline from its start, as the derived wall footprint draws them.
 */
function miteredSpan(floor: Floor, wallId: string): { start: number; end: number } {
  const wall = expandBays(floor).walls.find(({ id }) => id === wallId)!
  const { network } = deriveFloorPlanGeometry(floor)
  const edge = network.edges.find((candidate) => candidate.wallId === wallId)!
  const length = Math.hypot(wall.end.x - wall.start.x, wall.end.y - wall.start.y)
  const corners = Object.values(network.footprints[edge.index]!).map(
    ({ x, y }) =>
      ((x - wall.start.x) * (wall.end.x - wall.start.x) +
        (y - wall.start.y) * (wall.end.y - wall.start.y)) /
      length,
  )
  return {
    start: Math.max(...corners.filter((along) => along < length / 2)),
    end: Math.min(...corners.filter((along) => along > length / 2)),
  }
}

describe.each(CASES)('the windows of $name', (bayCase) => {
  it('keep the larger of the glazing jamb and the miter floor at each corner', () => {
    const floors = threeFacetMiterFloors(bayCase.bay, bayCase)

    expect(floors.map((floor) => floor > GLAZING_JAMB_MM)).toEqual(bayCase.pastTheJamb)
    expectJambs(
      floorOf(bayCase),
      bayCase.bay,
      floors.map((floor) => Math.max(GLAZING_JAMB_MM, floor)),
    )
  })

  it('stay 12.5 mm inside the mitered corners of their facet walls, which then do not fold', () => {
    const floor = floorOf(bayCase)
    const windows = expandBays(floor).windows

    expect(windows).toHaveLength(3)
    windows.forEach((window, index) => {
      const corners = miteredSpan(floor, window.hostWallId)
      const start = window.position - window.width / 2
      const end = window.position + window.width / 2

      expect(start, `facet ${index} at its start`).toBeGreaterThanOrEqual(
        corners.start + FACE_PAST_MITER_MM - LENGTH_TOLERANCE_MM,
      )
      expect(end, `facet ${index} at its end`).toBeLessThanOrEqual(
        corners.end - FACE_PAST_MITER_MM + LENGTH_TOLERANCE_MM,
      )
    })
  })
})

describe('the windows of an ordinary canted or box bay on 150 mm walls', () => {
  it.each([southBay(), sampleBoxBay({ side: 'negative' })])(
    'keep the jamb of the glazing at every corner of the $type',
    (bay) => {
      expectJambs(houseFloor([bay]), bay, Array<number>(4).fill(GLAZING_JAMB_MM))
    },
  )
})

// No command stores a depth of 0, but a file edited by hand can. Its corners stand on one line.
describe('the clear span of each facet of a bay that a file gives a depth of 0', () => {
  it.each([southBay({ depth: 0 }), sampleBoxBay({ depth: 0 })])(
    'keeps the jamb of the glazing at both ends on the $type',
    (bay) => {
      facetLengths(bay).forEach((length, index) => {
        const hosted = { bay, hostThickness: HOUSE_WALL_THICKNESS_MM }
        const clear = facetClearSpan(hosted, index, length)

        expect(clear.width, `width on facet ${index}`).toBeCloseTo(length - 2 * GLAZING_JAMB_MM)
        expect(clear.middle, `middle on facet ${index}`).toBeCloseTo(length / 2)
      })
    },
  )
})

interface WidthCase {
  name: string
  bayCase: Case
  facet: number
}

const WIDTH_CASES: WidthCase[] = [
  { name: 'the front of a box bay of thick facet walls', bayCase: thickBoxBay, facet: 1 },
  { name: 'a side of a box bay on a thick construction profile', bayCase: boxBayOnStone, facet: 0 },
]

describe.each(WIDTH_CASES)('a window with a width of its own on $name', ({ bayCase, facet }) => {
  const { bay, host } = bayCase
  const floors = threeFacetMiterFloors(bay, bayCase)
  const widest = Math.floor(
    facetLengths(bay)[facet]! -
      Math.max(GLAZING_JAMB_MM, floors[facet]!) -
      Math.max(GLAZING_JAMB_MM, floors[facet + 1]!),
  )

  function projectWith(ground: Bay[]) {
    const project = projectWithBays({ ground })
    Object.assign(project.floors[0]!.walls[0]!, host)
    return project
  }

  function setWidth(width: number) {
    const window: BayFacetWindow = { ...SAMPLE_WINDOW, width }
    return setBayFacetWindows(GROUND_FLOOR_ID, bay.id, [{ facet, window }])
  }

  it('is accepted at the widest that keeps the miter floor', () => {
    const project = projectWith([bay])

    bayDispatcher(project).dispatch(setWidth(widest))

    expect(groundBays(project)?.[0]?.facets?.[facet]?.window?.width).toBe(widest)
  })

  it('is refused 1 mm wider, though it would keep the jamb of the glazing', () => {
    const project = projectWith([bay])
    const before = structuredClone(project)

    expect(widest + 1).toBeLessThanOrEqual(facetLengths(bay)[facet]! - 2 * GLAZING_JAMB_MM)
    const rejection = refusalOf(bayDispatcher(project), setWidth(widest + 1))

    expectMessage(rejection, BAY_MESSAGES.windowTooWideForTheFacet)
    expect(project).toEqual(before)
  })

  it('is refused the same way when the bay is added with it', () => {
    const project = projectWith([])
    const facets = bay.facets!.map((entry, index) =>
      index === facet ? { window: { ...SAMPLE_WINDOW, width: widest + 1 } } : entry,
    )

    const rejection = refusalOf(bayDispatcher(project), addBay(GROUND_FLOOR_ID, { ...bay, facets }))

    expectMessage(rejection, BAY_MESSAGES.windowTooWideForTheFacet)
  })
})
