import { describe, it, expect } from 'vitest'
import {
  WALL_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  type SceneGraph,
  type SurfaceRef,
} from '../../core'
import { isSurfaceOfSelection } from './entity-surface'

/** The graph of floor `g` with those sides of a square; only all four walls close a room. */
function graphOfWalls(wallIds: readonly string[]): SceneGraph {
  const corners = [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 3000 },
    { x: 0, y: 3000 },
  ]
  const walls = corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length] ?? start, { id: `w${index + 1}` }),
  )
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [
    createFloor('G', { id: 'g', walls: walls.filter((wall) => wallIds.includes(wall.id)) }),
  ]
  return deriveSceneGraph(project)
}

describe('isSurfaceOfSelection', () => {
  const closed = graphOfWalls(['w1', 'w2', 'w3', 'w4'])
  const withoutW1 = graphOfWalls(['w2', 'w3', 'w4'])
  const selectedWall = new Set([`${WALL_NODE_PREFIX}w1`])
  const selectedRoom = new Set(closed.rooms.map((room) => room.id))
  const face: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }
  const floor: SurfaceRef = { kind: 'floor', floorId: 'g' }

  it('is true for a face of the one selected wall that the graph holds', () => {
    expect(isSurfaceOfSelection(face, selectedWall, closed)).toBe(true)
  })

  it('is false for a face of the one selected wall when the graph has no such wall', () => {
    expect(isSurfaceOfSelection(face, selectedWall, withoutW1)).toBe(false)
  })

  it('is true for the floor of the one selected room that the graph holds', () => {
    expect(isSurfaceOfSelection(floor, selectedRoom, closed)).toBe(true)
  })

  it('is false for the floor of the one selected room when the graph has no such room', () => {
    expect(isSurfaceOfSelection(floor, selectedRoom, withoutW1)).toBe(false)
  })
})
