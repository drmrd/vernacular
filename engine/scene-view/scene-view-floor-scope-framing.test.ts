import { describe, expect, it } from 'vitest'

import {
  DEFAULT_CEILING_HEIGHT_MM,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  sceneGraphForFloor,
  type Project,
} from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { createSceneView } from './scene-view'

const GROUND_ID = 'ground'
const ROOM_LENGTH_MM = 10000
const ROOM_WIDTH_MM = 6000

/** One closed room on the ground floor, under a hip roof when `roofed`. */
function roomProject(roofed: boolean): Project {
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
  return { ...project, floors: [roofed ? { ...ground, roofs: [sampleRoof()] } : ground] }
}

function oneFloorExtent(roofed: boolean) {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  const building = deriveSceneGraph(roomProject(roofed))
  view.update({
    graph: { ...sceneGraphForFloor(building, GROUND_ID), framedFloorId: GROUND_ID },
    edgeOverlay: false,
    showRoof: false,
  })
  return view.extent
}

function buildingExtent(roofed: boolean) {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  view.update({
    graph: deriveSceneGraph(roomProject(roofed)),
    edgeOverlay: false,
    showRoof: true,
  })
  return view.extent
}

describe('the framing of the one-floor view', () => {
  it('is the framing of the same room with no roof, because the roof is not drawn there', () => {
    const roofed = oneFloorExtent(true)
    const bare = oneFloorExtent(false)

    expect(roofed.pose).toEqual(bare.pose)
    expect(roofed.framingBounds).toEqual(bare.framingBounds)
    expect(roofed.bounds).toEqual(bare.bounds)
    expect(roofed.buildingTopWorld).toBe(bare.buildingTopWorld)
  })
})

describe('the framing of the whole-building view with the roof shown', () => {
  it('reaches above the top of the walls to the roof', () => {
    expect(buildingExtent(true).buildingTopWorld).toBeGreaterThan(DEFAULT_CEILING_HEIGHT_MM)
    expect(buildingExtent(false).buildingTopWorld).toBe(DEFAULT_CEILING_HEIGHT_MM)
  })
})
