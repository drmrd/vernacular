import { describe, expect, it } from 'vitest'

import { outdoorFaceDrawList, type Project, type RoofSceneNode, type SurfaceRef } from '../../core'

import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { buildGableWalls } from './roof-gable-builder'
import { eastWallOnly, groupOfRole, nameOfGroup, paintOf, pickFrom } from './roof-node-test-support'
import { meshesOf } from './wall-test-support'

const STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'f1' }
const OUTSIDE_THE_EAST_GABLE: [number, number, number] = [11000, 3000, -1500]
const TOWARD_THE_HOUSE: [number, number, number] = [-1, 0, 0]

/** The distinct materials the role's faces are drawn with, over all pieces. */
const drawnOn = (
  node: RoofSceneNode,
  paint: Project['paint'],
  role: 'exteriorFace' | 'interiorFace',
): string[] => {
  const group = buildGableWalls(node, new RecordingProvider(), paint)
  const names = meshesOf(group).map((mesh) => nameOfGroup(mesh, groupOfRole(mesh, role)))
  return [...new Set(names)]
}

/** A gable over a wall, with every surface the outside can take, the preferred one first. */
const gableOverAWall = (): { node: RoofSceneNode; chain: SurfaceRef[] } => {
  const fallbacks = outdoorFaceDrawList('wall-under', 'right', 'f1')
  const node = eastWallOnly({ outsideFallbacks: fallbacks })
  return { node, chain: [node.gableWalls[0]!.outside, ...fallbacks] }
}

describe('the cladding of a gable wall', () => {
  it.each([
    ['its own entry', 0],
    ['the cladding of the wall below', 1],
    ['the cladding of the story', 2],
    ['the whole side of the wall below', 3],
  ])('draws the outside with %s when no preferred surface has paint', (_name, rank) => {
    const { node, chain } = gableOverAWall()
    const paint = paintOf(...chain.slice(rank))

    expect(drawnOn(node, paint, 'exteriorFace')).toEqual([
      materialNameOf('exteriorFace', chain[rank]),
    ])
    expect(drawnOn(node, paint, 'interiorFace')).toEqual([
      materialNameOf('interiorFace', node.gableWalls[0]!.inside),
    ])
  })

  it('draws the story cladding on a gable with no wall under its edge', () => {
    const node = eastWallOnly()

    expect(drawnOn(node, paintOf(STORY), 'exteriorFace')).toEqual([
      materialNameOf('exteriorFace', STORY),
    ])
  })

  it('gives a pick on an outside face drawn with the story cladding the gable surface', () => {
    const node = eastWallOnly()
    const group = buildGableWalls(node, new RecordingProvider(), paintOf(STORY))

    const surface = pickFrom(group, OUTSIDE_THE_EAST_GABLE, TOWARD_THE_HOUSE)

    expect(drawnOn(node, paintOf(STORY), 'exteriorFace')).toEqual([
      materialNameOf('exteriorFace', STORY),
    ])
    expect(surface).toEqual(node.gableWalls[0]!.outside)
  })
})
