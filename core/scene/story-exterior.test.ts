import { describe, expect, it } from 'vitest'
import { HOUSE_FLOOR_ID, UPPER_FLOOR_ID } from '../bay/bay-house-test-support'
import * as core from '../index'
import { surfaceKey } from '../model/paint'
import { outdoorFacesOfStory } from './outdoor-faces-of-story'
import type { GableWallNode } from './roof-gable-walls'
import { storyExteriorOf } from './story-exterior'
import {
  EXTERIOR_GRAPH,
  GROUND_ROOF_ID,
  UPPER_ROOF_ID,
  gableSurface,
  porchGableSurfaces,
} from './story-exterior-test-support'

const outsideKeys = (gables: readonly GableWallNode[]) =>
  gables.map((gable) => surfaceKey(gable.outside)).sort()

describe('the outside of one story', () => {
  it.each([
    [HOUSE_FLOOR_ID, GROUND_ROOF_ID],
    [UPPER_FLOOR_ID, UPPER_ROOF_ID],
  ])('holds the outdoor faces and the roof gables of the story %s alone', (floorId, roofId) => {
    const exterior = storyExteriorOf(EXTERIOR_GRAPH, floorId)

    expect(exterior.floorId).toBe(floorId)
    expect(exterior.outdoorFaces.length).toBeGreaterThan(0)
    expect(exterior.outdoorFaces).toEqual(outdoorFacesOfStory(EXTERIOR_GRAPH, floorId))
    expect(outsideKeys(exterior.gableWalls)).toEqual(
      ['east', 'west'].map((edgeId) => surfaceKey(gableSurface(roofId, edgeId))),
    )
  })

  it('leaves out the gables of a porch roof', () => {
    const porchKeys = porchGableSurfaces().map(surfaceKey)
    expect(porchKeys).toHaveLength(2)

    const keys = outsideKeys(storyExteriorOf(EXTERIOR_GRAPH, HOUSE_FLOOR_ID).gableWalls)

    expect(keys.filter((key) => porchKeys.includes(key))).toEqual([])
  })

  it('is empty for a graph with no plan geometry and no roof', () => {
    expect(storyExteriorOf({ elements: {} }, HOUSE_FLOOR_ID)).toEqual({
      floorId: HOUSE_FLOOR_ID,
      outdoorFaces: [],
      gableWalls: [],
    })
  })

  it('is exported by core', () => {
    expect(core.storyExteriorOf).toBe(storyExteriorOf)
  })
})
