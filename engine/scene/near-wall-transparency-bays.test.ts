import { describe, expect, it } from 'vitest'
import { deriveSceneGraph } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { sceneOnce } from '../testing'
import { updateNearWallTransparency } from './near-wall-transparency'
import { enrollNearWallTargets } from './near-wall-transparency-enrollment'
import { piecesOf } from './near-wall-transparency-test-support'

const FACETS = ['wall:bay:bay-1:facet:0', 'wall:bay:bay-1:facet:1', 'wall:bay:bay-1:facet:2']
/** In world space plan y maps to -z, so the south of the house is positive z. */
const SOUTH_OF_THE_HOUSE = { x: 4000, z: 9000 }
const NORTH_OF_THE_HOUSE = { x: 4000, z: -9000 }

function fadedHouseWithBay(camera: { x: number; z: number }) {
  const graph = deriveSceneGraph(houseProject(houseFloor([southBay()])))
  const root = sceneOnce(graph).root
  updateNearWallTransparency(enrollNearWallTargets(root, graph), camera)
  return root
}

describe('the near-wall fade of the facets of a bay', () => {
  it('fades every facet for a camera outside the bay, with the walls on that side', () => {
    const root = fadedHouseWithBay(SOUTH_OF_THE_HOUSE)

    for (const id of [...FACETS, 'wall:south']) {
      expect(
        piecesOf(root, id).every((piece) => piece.faded),
        id,
      ).toBe(true)
    }
    expect(piecesOf(root, 'wall:north').some((piece) => piece.faded)).toBe(false)
  })

  it('fades no facet for a camera on the far side of the house', () => {
    const root = fadedHouseWithBay(NORTH_OF_THE_HOUSE)

    for (const id of FACETS) {
      expect(
        piecesOf(root, id).some((piece) => piece.faded),
        id,
      ).toBe(false)
    }
  })
})
