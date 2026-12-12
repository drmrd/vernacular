import { describe, expect, it } from 'vitest'

import {
  DEFAULT_CEILING_HEIGHT_MM,
  ROOF_KIND_ID,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  sceneGraphForFloor,
} from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { createSceneView, type SceneView } from './scene-view'
import { builtObjects } from './scene-view-test-support'

const GROUND_ID = 'ground'
const ROOM_LENGTH_MM = 10000
const ROOM_WIDTH_MM = 6000

function roofedRoomGraph() {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOM_LENGTH_MM, y: 0 },
    { x: ROOM_LENGTH_MM, y: ROOM_WIDTH_MM },
    { x: 0, y: ROOM_WIDTH_MM },
  ]
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, { id: `w${index}` }),
  )
  const project = createEmptyProject({
    name: 'Room',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const ground = createFloor(GROUND_ID, { id: GROUND_ID, elevation: 0, walls })
  const building = deriveSceneGraph({ ...project, floors: [{ ...ground, roofs: [sampleRoof()] }] })
  return { ...sceneGraphForFloor(building, GROUND_ID), framedFloorId: GROUND_ID }
}

const GRAPH = roofedRoomGraph()

function showRoofOn(view: SceneView, showRoof: boolean): void {
  view.update({ graph: GRAPH, edgeOverlay: false, showRoof })
}

const roofsOf = (view: SceneView) =>
  builtObjects(view.root).filter((object) => object.userData.element.kind === ROOF_KIND_ID)

describe('one view of a single floor, as its roof is shown and hidden', () => {
  it('mounts the roof and reaches the ridge once the roof is shown after being hidden', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    showRoofOn(view, false)
    expect(roofsOf(view)).toHaveLength(0)
    expect(view.extent.buildingTopWorld).toBe(DEFAULT_CEILING_HEIGHT_MM)

    showRoofOn(view, true)

    expect(roofsOf(view).length).toBeGreaterThan(0)
    expect(view.extent.buildingTopWorld).toBeGreaterThan(DEFAULT_CEILING_HEIGHT_MM)
  })

  it('drops the roof and returns to the top of the walls once the roof is hidden after being shown', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    showRoofOn(view, true)
    expect(roofsOf(view).length).toBeGreaterThan(0)
    expect(view.extent.buildingTopWorld).toBeGreaterThan(DEFAULT_CEILING_HEIGHT_MM)

    showRoofOn(view, false)

    expect(roofsOf(view)).toHaveLength(0)
    expect(view.extent.buildingTopWorld).toBe(DEFAULT_CEILING_HEIGHT_MM)
  })
})
