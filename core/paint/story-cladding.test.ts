import { describe, expect, it } from 'vitest'
import { HOUSE_FLOOR_ID, UPPER_FLOOR_ID } from '../bay/bay-house-test-support'
import { colorFromHex } from '../color/color'
import * as core from '../index'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../model/paint'
import type { Project } from '../model/types'
import { facetWallId } from '../scene/bay-node-id'
import { storyExteriorOf } from '../scene/story-exterior'
import {
  EXTERIOR_GRAPH,
  GROUND_ROOF_ID,
  UPPER_ROOF_ID,
  gableSurface,
  porchGableSurfaces,
} from '../scene/story-exterior-test-support'
import { exteriorRegionRef } from './outdoor-face-surfaces'
import { ownCladdingCount, ownCladdingsOnStory, storyHasCladding } from './story-cladding'

const GROUND = storyExteriorOf(EXTERIOR_GRAPH, HOUSE_FLOOR_ID)

const storyOf = (floorId: string): SurfaceRef => ({ kind: 'story-exterior', floorId })
const STORY = storyOf(HOUSE_FLOOR_ID)
const FACET = facetWallId('bay-1', 1)
const SOUTH_OUTDOORS = exteriorRegionRef('south', 'right')
const SOUTH_INDOORS = exteriorRegionRef('south', 'left')
const GARDEN_LEFT = exteriorRegionRef('garden', 'left')
const GARDEN_RIGHT = exteriorRegionRef('garden', 'right')
const FACET_OUTDOORS = exteriorRegionRef(FACET, 'right')
const FACET_INDOORS = exteriorRegionRef(FACET, 'left')
const UPPER_WALL = exteriorRegionRef('upper-south', 'right')
const WHOLE_SOUTH: SurfaceRef = { kind: 'wall-face', wallId: 'south', side: 'right' }
const GABLE = gableSurface(GROUND_ROOF_ID, 'east')

const BRICK_RED = solidTreatment(colorFromHex('#8a3b2b'), 'matte')

function paintOn(...surfaces: SurfaceRef[]): Project['paint'] {
  return Object.fromEntries(surfaces.map((surface) => [surfaceKey(surface), BRICK_RED]))
}

const byKey = (refs: readonly SurfaceRef[]) =>
  [...refs].sort((first, second) => surfaceKey(first).localeCompare(surfaceKey(second)))

describe('whether a story has a cladding', () => {
  it.each<[string, SurfaceRef]>([
    ['the entry of the story', STORY],
    ['a wall with its own on the outdoor side', SOUTH_OUTDOORS],
    ['a garden wall with its own on one side', GARDEN_LEFT],
    ['a bay facet with its own on the outdoor side', FACET_OUTDOORS],
    ['an entry on the outside of a gable of its roof', GABLE],
  ])('is so for %s', (_, surface) => {
    expect(storyHasCladding(paintOn(surface), GROUND)).toBe(true)
  })

  it.each<[string, SurfaceRef]>([
    ['a whole side of a wall', WHOLE_SOUTH],
    ['an own cladding on a side of a wall toward a room', SOUTH_INDOORS],
    ['an own cladding on a partition', exteriorRegionRef('partition', 'right')],
    ['an own cladding on a side of a facet toward the bay', FACET_INDOORS],
    ['the inside of a gable', gableSurface(GROUND_ROOF_ID, 'east', 'inside')],
    ['the entry of another story', storyOf(UPPER_FLOOR_ID)],
    ['an own cladding on a wall of another story', UPPER_WALL],
    ['a gable of another story', gableSurface(UPPER_ROOF_ID, 'east')],
  ])('is not so for %s', (_, surface) => {
    expect(storyHasCladding(paintOn(surface), GROUND)).toBe(false)
  })

  it('is not so for a gable of a porch roof', () => {
    const surfaces = porchGableSurfaces()
    expect(surfaces).not.toEqual([])

    expect(storyHasCladding(paintOn(...surfaces), GROUND)).toBe(false)
  })

  it('is not so with no paint', () => {
    expect(storyHasCladding(undefined, GROUND)).toBe(false)
  })
})

describe('the count of walls with their own cladding', () => {
  it.each<{ what: string; surfaces: SurfaceRef[]; count: number }>([
    {
      what: 'a garden wall clad on both sides',
      surfaces: [GARDEN_LEFT, GARDEN_RIGHT],
      count: 1,
    },
    {
      what: 'two walls and a bay facet',
      surfaces: [GARDEN_RIGHT, SOUTH_OUTDOORS, FACET_OUTDOORS],
      count: 3,
    },
    {
      what: 'entries that no side outdoors on this story owns',
      surfaces: [STORY, GABLE, WHOLE_SOUTH, SOUTH_INDOORS, FACET_INDOORS, UPPER_WALL],
      count: 0,
    },
  ])('is $count for $what', ({ surfaces, count }) => {
    expect(ownCladdingCount(paintOn(...surfaces), GROUND)).toBe(count)
  })

  it('is 0 with no paint', () => {
    expect(ownCladdingCount(undefined, GROUND)).toBe(0)
  })
})

describe('the own claddings on a story', () => {
  const paint = paintOn(
    STORY,
    GABLE,
    WHOLE_SOUTH,
    SOUTH_INDOORS,
    GARDEN_LEFT,
    GARDEN_RIGHT,
    FACET_OUTDOORS,
    UPPER_WALL,
  )

  it.each([
    [HOUSE_FLOOR_ID, [SOUTH_INDOORS, GARDEN_LEFT, GARDEN_RIGHT, FACET_OUTDOORS]],
    [UPPER_FLOOR_ID, [UPPER_WALL]],
  ])(
    'are those of the walls and facets of %s, drawn or not, and no whole side',
    (floorId, refs) => {
      const found = ownCladdingsOnStory(paint, EXTERIOR_GRAPH.walls, floorId)

      expect(byKey(found)).toEqual(byKey(refs))
    },
  )

  it('are none with no paint', () => {
    expect(ownCladdingsOnStory(undefined, EXTERIOR_GRAPH.walls, HOUSE_FLOOR_ID)).toEqual([])
  })

  it('are exported by core, with the other questions about a story', () => {
    expect(core.ownCladdingsOnStory).toBe(ownCladdingsOnStory)
    expect(core.ownCladdingCount).toBe(ownCladdingCount)
    expect(core.storyHasCladding).toBe(storyHasCladding)
  })
})
