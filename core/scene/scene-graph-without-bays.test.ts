import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject } from '../bay/bay-house-test-support'
import { createOpening } from '../model/factories'
import { wallNetworkBuildCount } from '../topology/wall-network-memo'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const ONE_BUILD = 1
const door = createOpening({
  id: 'door',
  type: 'single-swing-door',
  hostWallId: 'south',
  position: 1500,
  width: 900,
})

describe('the scene graph of a floor with no bay', () => {
  it('is the same with no list of bays and with an empty one', () => {
    const without = houseProject(houseFloor([], { openings: [door] }))
    const empty = houseProject(houseFloor([], { openings: [door], bays: [] }))

    expect(deriveSceneGraph(empty)).toStrictEqual(deriveSceneGraph(without))
    expect(createSceneGraphDeriver()(empty)).toStrictEqual(deriveSceneGraph(without))
  })

  it('holds one wall node for each drawn wall, with the fields of a plain wall only', () => {
    const { walls } = deriveSceneGraph(houseProject(houseFloor([], { bays: [] })))

    expect(walls.map(({ id }) => id)).toEqual([
      'wall:south',
      'wall:east',
      'wall:north',
      'wall:west',
    ])
    for (const wall of walls) {
      expect(Object.keys(wall).sort()).toEqual([
        'element',
        'floorId',
        'height',
        'id',
        'kind',
        'path',
        'thickness',
      ])
    }
  })

  it('takes one build of the wall network, for the pure projection and the deriver together', () => {
    const project = houseProject(houseFloor([], { bays: [] }))
    const before = wallNetworkBuildCount()

    deriveSceneGraph(project)
    createSceneGraphDeriver()(project)

    expect(wallNetworkBuildCount() - before).toBe(ONE_BUILD)
  })
})
