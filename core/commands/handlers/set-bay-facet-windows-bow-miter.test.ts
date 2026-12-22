import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { facetLengths } from '../../bay/bay-facets'
import { miterFloors } from '../../bay/bay-miter-test-support'
import { BOW_WINDOW, sampleBowBay } from '../../bay/bay-test-support'
import type { BayFacetWindow } from '../../model/bay'
import { addBay, setBayFacetWindows } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const THICK_HOST_WALL_MM = 400
const SOLID_WALL_JAMB_MM = 50
const SOLID_HALF_POST_MM = 25
const STONE_PROFILE = 'solid-masonry-stone'
const STONE_PROFILE_THICKNESS_MM = 316
const BOW = sampleBowBay()

/**
 * The widest window of the first facet that keeps the miter floor at its two corners: the setback
 * of the host wall end and of the corner between facets, each with 12.5 mm past it, taken where
 * that exceeds the solid jamb and the half post.
 */
function widestOnThickHostWall(thickness = THICK_HOST_WALL_MM): number {
  const [wallEnd, between] = miterFloors(BOW, thickness)
  const jambs = Math.max(SOLID_WALL_JAMB_MM, wallEnd!) + Math.max(SOLID_HALF_POST_MM, between!)
  return facetLengths(BOW)[0]! - jambs
}

function projectOnThickHostWall() {
  const project = projectWithBays({ ground: [BOW] })
  project.floors[0]!.walls[0]!.thickness = THICK_HOST_WALL_MM
  return project
}

function setFirstFacetWidth(width: number) {
  const window: BayFacetWindow = { ...BOW_WINDOW, width }
  return setBayFacetWindows(GROUND_FLOOR_ID, BOW.id, [{ facet: 0, window }])
}

describe('a window with a width of its own on the first facet of a bow on a thick host wall', () => {
  it('is accepted at the widest that keeps the miter floor of its corners', () => {
    const project = projectOnThickHostWall()
    const width = Math.floor(widestOnThickHostWall())

    bayDispatcher(project).dispatch(setFirstFacetWidth(width))

    expect(groundBays(project)?.[0]?.facets?.[0]?.window?.width).toBe(width)
  })

  it('is refused 1 mm past the widest that keeps the miter floor of its corners', () => {
    const project = projectOnThickHostWall()
    const before = structuredClone(project)
    const width = Math.ceil(widestOnThickHostWall()) + 1

    const rejection = refusalOf(bayDispatcher(project), setFirstFacetWidth(width))

    expectMessage(rejection, BAY_MESSAGES.windowTooWideForTheFacet)
    expect(project).toEqual(before)
  })
})

describe('a window with a width of its own on the first facet of a bow on a host wall with a construction profile', () => {
  it('is refused 1 mm past the widest that keeps the miter floor of the thickness of the profile', () => {
    const project = projectWithBays({ ground: [BOW] })
    const host = project.floors[0]!.walls[0]!
    host.constructionProfile = STONE_PROFILE
    const before = structuredClone(project)
    const width = Math.ceil(widestOnThickHostWall(STONE_PROFILE_THICKNESS_MM)) + 1

    expect(host.thickness).not.toBe(STONE_PROFILE_THICKNESS_MM)
    const rejection = refusalOf(bayDispatcher(project), setFirstFacetWidth(width))

    expectMessage(rejection, BAY_MESSAGES.windowTooWideForTheFacet)
    expect(project).toEqual(before)
  })
})

describe('adding a bow with a window of its own width on its first facet on a thick host wall', () => {
  function bowWithFirstFacetWidth(width: number) {
    const window: BayFacetWindow = { ...BOW_WINDOW, width }
    return { ...BOW, facets: [{ window }, ...BOW.facets!.slice(1)] }
  }

  it('is accepted at the widest that keeps the miter floor of its corners', () => {
    const project = projectWithBays()
    project.floors[0]!.walls[0]!.thickness = THICK_HOST_WALL_MM
    const width = Math.floor(widestOnThickHostWall())

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, bowWithFirstFacetWidth(width)))

    expect(groundBays(project)).toHaveLength(1)
  })

  it('is refused 1 mm past the widest that keeps the miter floor of its corners', () => {
    const project = projectWithBays()
    project.floors[0]!.walls[0]!.thickness = THICK_HOST_WALL_MM
    const before = structuredClone(project)
    const width = Math.ceil(widestOnThickHostWall()) + 1

    const rejection = refusalOf(
      bayDispatcher(project),
      addBay(GROUND_FLOOR_ID, bowWithFirstFacetWidth(width)),
    )

    expectMessage(rejection, BAY_MESSAGES.windowTooWideForTheFacet)
    expect(project).toEqual(before)
  })
})

describe('a window with a width of its own on the first facet of a bow whose host wall is gone', () => {
  /** A host wall that is gone draws no facet wall, so only the solid jamb and the half post remain. */
  function widestWithNoHostWall(): number {
    return facetLengths(BOW)[0]! - SOLID_WALL_JAMB_MM - SOLID_HALF_POST_MM
  }

  function projectWithNoHostWall() {
    const project = projectWithBays({ ground: [BOW] })
    project.floors[0]!.walls = []
    return project
  }

  it('is accepted at the widest between the solid jamb and the half post', () => {
    const project = projectWithNoHostWall()
    const width = Math.floor(widestWithNoHostWall())

    bayDispatcher(project).dispatch(setFirstFacetWidth(width))

    expect(groundBays(project)?.[0]?.facets?.[0]?.window?.width).toBe(width)
  })

  it('is refused 1 mm past the widest between the solid jamb and the half post', () => {
    const project = projectWithNoHostWall()
    const before = structuredClone(project)
    const width = Math.ceil(widestWithNoHostWall()) + 1

    const rejection = refusalOf(bayDispatcher(project), setFirstFacetWidth(width))

    expectMessage(rejection, BAY_MESSAGES.windowTooWideForTheFacet)
    expect(project).toEqual(before)
  })
})
