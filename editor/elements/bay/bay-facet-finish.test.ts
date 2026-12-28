import { describe, expect, it } from 'vitest'
import {
  deriveFloorPlanGeometry,
  exteriorRegionRef,
  facetWallId,
  outdoorFaces,
  storyExteriorRef,
  type Floor,
  type SurfaceRef,
} from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseWall,
  houseWalls,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import { claddableFacets, facetTarget, shownFacet, type CladdableFacet } from './bay-facet-finish'

function facet(
  index: number,
  name: string,
  sides: CladdableFacet['sides'] = ['right'],
): CladdableFacet {
  return { index, name, wallId: facetWallId('bay-1', index), sides }
}

/** The facets of the south bay, from the left: the leftmost has the highest index. */
const FACETS = [facet(2, 'Left side'), facet(1, 'Front'), facet(0, 'Right side')] as const
const [LEFT_SIDE, FRONT, RIGHT_SIDE] = FACETS

const EITHER_SIDE = ['left', 'right'] as const
const GARDEN_FRONT = facet(1, 'Front', EITHER_SIDE)
const GARDEN_FACETS = [facet(2, 'Left side', EITHER_SIDE), GARDEN_FRONT]

function wholeSide(wallId: string, side: 'left' | 'right'): SurfaceRef {
  return { kind: 'wall-face', wallId, side }
}

const STORY = storyExteriorRef(HOUSE_FLOOR_ID)

function claddableOn(floor: Floor): CladdableFacet[] {
  return claddableFacets(floor.bays![0]!, outdoorFaces(deriveFloorPlanGeometry(floor)))
}

describe('the facets of a bay that can be clad', () => {
  it('are listed from the left, each with its wall id and its outdoor side', () => {
    expect(claddableOn(houseFloor([southBay()]))).toEqual(FACETS)
  })

  it('keep their names and reverse their indexes on the other side of the host wall', () => {
    const [south, ...others] = houseWalls()
    const reversed = houseWall('south', south!.end, south!.start)
    const floor = houseFloor([southBay({ side: 'positive' })], { walls: [reversed, ...others] })

    expect(claddableOn(floor)).toEqual([
      facet(0, 'Left side', ['left']),
      facet(1, 'Front', ['left']),
      facet(2, 'Right side', ['left']),
    ])
  })

  it('are numbered from the left on a bow of five', () => {
    const floor = houseFloor([sampleBowBay({ side: 'negative' })])

    expect(claddableOn(floor)).toEqual(
      [4, 3, 2, 1, 0].map((index, place) => facet(index, `Facet ${place + 1}`)),
    )
  })
})

describe('the facets of a bay that have an outdoor face', () => {
  it('leave out a facet inside a neighbor room, and the others keep their names', () => {
    const neighborRoom = [
      houseWall('shed-west', { x: 4600, y: -600 }, { x: 4600, y: -1200 }),
      houseWall('shed-south', { x: 4600, y: -1200 }, { x: 6000, y: -1200 }),
      houseWall('shed-east', { x: 6000, y: -1200 }, { x: 6000, y: 0 }),
    ]
    const floor = houseFloor([southBay()], { walls: [...houseWalls(), ...neighborRoom] })

    expect(claddableOn(floor)).toEqual([FRONT, RIGHT_SIDE])
  })

  it('have both sides, left before right, for a bay on a garden wall', () => {
    const gardenWall = houseWalls().slice(0, 1)
    const floor = houseFloor([southBay()], { walls: gardenWall })

    expect(claddableOn(floor)).toEqual([
      facet(2, 'Left side', EITHER_SIDE),
      facet(1, 'Front', EITHER_SIDE),
      facet(0, 'Right side', EITHER_SIDE),
    ])
  })

  it('are none for a bay too wide for its wall, which is set aside', () => {
    expect(claddableOn(houseFloor([southBay({ width: 9000 })]))).toEqual([])
  })
})

describe('the facet that the section shows for an active wall face', () => {
  it('is the facet of an active region over the chosen one, on the side of the region', () => {
    const active = exteriorRegionRef(GARDEN_FRONT.wallId, 'right')

    expect(shownFacet(GARDEN_FACETS, active, 2)).toEqual({ facet: GARDEN_FRONT, side: 'right' })
  })

  it('is the facet of an active room side, shown on its outdoor side', () => {
    const active = wholeSide(FRONT.wallId, 'left')

    expect(shownFacet(FACETS, active, LEFT_SIDE.index)).toEqual({ facet: FRONT, side: 'right' })
  })

  it('keeps the side of an active whole side that is outdoors', () => {
    const active = wholeSide(GARDEN_FRONT.wallId, 'right')

    expect(shownFacet(GARDEN_FACETS, active, 2)).toEqual({ facet: GARDEN_FRONT, side: 'right' })
  })
})

describe('the side of a facet with both sides outdoors while neither of them is active', () => {
  it.each([
    { surface: 'the story', active: STORY },
    { surface: 'nothing', active: null },
    { surface: 'the right side of a drawn wall', active: wholeSide('south', 'right') },
  ])('is the left one while the active surface is $surface', ({ active }) => {
    expect(shownFacet(GARDEN_FACETS, active, GARDEN_FRONT.index)).toEqual({
      facet: GARDEN_FRONT,
      side: 'left',
    })
  })
})

describe('the facet that the section shows when the active surface names none of them', () => {
  it.each([
    { surface: 'the story', active: STORY },
    { surface: 'nothing', active: null },
    { surface: 'a side of a drawn wall', active: wholeSide('south', 'right') },
    {
      surface: 'a facet of another bay',
      active: exteriorRegionRef(facetWallId('bay-10', 0), 'right'),
    },
  ])('is the chosen one while the active surface is $surface', ({ active }) => {
    expect(shownFacet(FACETS, active, FRONT.index)).toEqual({ facet: FRONT, side: 'right' })
  })

  it('is the chosen one while the active facet has no outdoor face', () => {
    const active = exteriorRegionRef(RIGHT_SIDE.wallId, 'right')

    expect(shownFacet([LEFT_SIDE, FRONT], active, LEFT_SIDE.index)).toEqual({
      facet: LEFT_SIDE,
      side: 'right',
    })
  })

  it.each([
    { when: 'none is chosen', facets: FACETS, chosen: undefined, lowest: RIGHT_SIDE },
    { when: 'the chosen one is gone', facets: FACETS, chosen: 4, lowest: RIGHT_SIDE },
    { when: 'index 0 cannot be clad', facets: [LEFT_SIDE, FRONT], chosen: 0, lowest: FRONT },
    {
      when: 'the lowest is at the left',
      facets: [RIGHT_SIDE, FRONT],
      chosen: undefined,
      lowest: RIGHT_SIDE,
    },
  ])('is the one with the lowest index when $when', ({ facets, chosen, lowest }) => {
    expect(shownFacet(facets, null, chosen)).toEqual({ facet: lowest, side: 'right' })
  })

  it('is none when the bay has no facet that can be clad', () => {
    expect(shownFacet([], exteriorRegionRef(FRONT.wallId, 'right'), FRONT.index)).toBeUndefined()
  })
})

describe('the surface that choosing a facet makes active', () => {
  const shown = { facet: GARDEN_FRONT, side: 'right' } as const
  const region = exteriorRegionRef(GARDEN_FRONT.wallId, 'right')
  const story = (hasCladding: boolean) => ({ floorId: HOUSE_FLOOR_ID, hasCladding })

  it('stays the story while the story is active and has no cladding', () => {
    expect(facetTarget(shown, STORY, story(false))).toEqual(STORY)
  })

  it('is the region of the facet when the active story has a cladding', () => {
    expect(facetTarget(shown, STORY, story(true))).toEqual(region)
  })

  it.each([
    {
      surface: 'the region of another facet',
      active: exteriorRegionRef(LEFT_SIDE.wallId, 'right'),
    },
    { surface: 'a whole side of the facet', active: wholeSide(GARDEN_FRONT.wallId, 'left') },
    { surface: 'nothing', active: null },
  ])('is the region of the facet while the active surface is $surface', ({ active }) => {
    expect(facetTarget(shown, active, story(false))).toEqual(region)
    expect(facetTarget(shown, active, story(true))).toEqual(region)
  })
})
